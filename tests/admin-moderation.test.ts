import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {accountStatus, businessDeadline, dueState} from '../lib/admin/rules';

test('prazo ANPD: 3 dias úteis, pulando fim de semana e feriado nacional', () => {
  // Ciência numa sexta (18/12/2026): seg 21, ter 22, qua 23 → fim do dia 23 em Brasília.
  assert.equal(businessDeadline('2026-12-18T15:00:00-03:00').toISOString(), '2026-12-24T02:59:59.000Z');
  // Ciência na terça 22/12: qua 23, qui 24, (25 Natal) seg 28.
  assert.equal(businessDeadline('2026-12-22T10:00:00-03:00').toISOString(), '2026-12-29T02:59:59.000Z');
});

test('status derivado e leitura de prazo', () => {
  assert.equal(accountStatus({age_group: 'teen_linked', guardian_status: 'pending'}, null), 'guardian');
  assert.equal(accountStatus({}, {suspended_until: new Date(Date.now() + 60_000).toISOString()}), 'suspended');
  assert.equal(accountStatus({}, {is_banned: true}), 'banned');
  assert.equal(dueState(new Date(Date.now() - 1000), 1000).tone, 'late');
});

test('Postgres: campos de equipe protegidos, suspensão bloqueia, trilha imutável, 80/20 e prazos LGPD', async () => {
  const db = new PGlite();
  const user = '10000000-0000-4000-8000-000000000001', staff = '10000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;grant usage on schema public to authenticated,anon,service_role;
      create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,display_name text);
      grant select(id,display_name) on public.profiles to authenticated;grant update(display_name) on public.profiles to authenticated;
      alter table public.profiles enable row level security;create policy own on public.profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
      create table public.posts(id uuid primary key default gen_random_uuid(),author_id uuid references auth.users(id),content text);
      create table public.rooms(id uuid primary key default gen_random_uuid(),name text,created_by uuid references auth.users(id));
      create table public.room_messages(id uuid primary key default gen_random_uuid(),room_id uuid references public.rooms(id) on delete cascade,author_id uuid);
      grant select,insert on public.posts to authenticated;create policy own_posts on public.posts for all to authenticated using(true) with check(author_id=auth.uid());
      insert into auth.users values('${user}','u@x.com'),('${staff}','s@x.com');insert into public.profiles values('${user}','U'),('${staff}','S');`);
    await db.exec(readFileSync(new URL('../supabase/moderation.sql', import.meta.url), 'utf8'));
    const sql = readFileSync(new URL('../supabase/admin-moderation.sql', import.meta.url), 'utf8');
    await db.exec(sql);
    await db.exec(sql); // repetível

    // Usuário não se promove a admin nem se des-suspende.
    await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);`);
    await assert.rejects(() => db.exec(`update public.profiles set is_admin=true where id='${user}'`), /permission denied|administrativos/i);
    await db.exec(`reset role;update public.profiles set suspended_until=now()+interval '7 days' where id='${user}';`);
    await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);`);
    await assert.rejects(() => db.exec(`insert into public.posts(author_id,content) values('${user}','oi')`), /row-level security/i);
    await assert.rejects(() => db.exec('select * from public.audit_logs'), /permission denied/i);
    await assert.rejects(() => db.exec('select * from public.banned_hashes'), /permission denied/i);

    // Trilha imutável; só logs de acesso vencidos podem sair.
    await db.exec(`reset role;set role service_role;insert into public.audit_logs(category,action,actor_id) values('moderation','user.warned','${staff}');
      insert into public.audit_logs(category,action,retention_until) values('security_access','admin.viewed',now()-interval '1 day');`);
    await assert.rejects(() => db.exec(`update public.audit_logs set reason='x'`), /imutável|permission denied/i);
    await assert.rejects(() => db.exec(`delete from public.audit_logs where category='moderation'`), /imutável|permission denied/i);
    assert.equal((await db.query<{n: number}>('select public.purge_expired_access_logs() as n')).rows[0].n, 1);

    // Ações de moderação são só de inclusão.
    await db.exec(`insert into public.moderation_actions(target_user_id,action,reason,actor_id) values('${user}','warning','spam repetido','${staff}')`);
    await assert.rejects(() => db.exec(`delete from public.moderation_actions`), /imutável|permission denied/i);

    // 80/20 calculado no banco.
    await db.exec(`insert into public.monetization_payouts(user_id,period,gross_cents) values('${user}','2026-12-01',10001)`);
    const payout = (await db.query<{creator_cents: string; apollux_cents: string}>('select creator_cents,apollux_cents from public.monetization_payouts')).rows[0];
    assert.equal(Number(payout.creator_cents) + Number(payout.apollux_cents), 10001);
    assert.equal(Number(payout.creator_cents), 8000);

    // Prazo LGPD: exclusão 30 dias, acesso 15.
    await db.exec(`insert into public.lgpd_requests(requester_email,kind,received_at) values('u@x.com','deletion','2026-12-01T00:00:00Z'),('u@x.com','access','2026-12-01T00:00:00Z')`);
    const due = (await db.query<{kind: string; days: number}>(`select kind,extract(day from due_at-received_at)::int as days from public.lgpd_requests order by kind`)).rows;
    assert.deepEqual(due.map(row => [row.kind, row.days]), [['access', 15], ['deletion', 30]]);

    // Denúncia anônima continua impossível.
    await assert.rejects(() => db.exec(`insert into public.reports(target_type,target_id,reason) values('post',gen_random_uuid(),'motivo')`), /null value|not-null/i);
  } finally { await db.close(); }
});

test('Postgres: instalação antiga com reports em text não quebra moderation.sql nem admin-moderation.sql (uuid = text)', async () => {
  const db = new PGlite();
  const user = '10000000-0000-4000-8000-000000000001', post = '30000000-0000-4000-8000-000000000001';
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;grant usage on schema public to authenticated,anon,service_role;
      create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,display_name text);
      create table public.posts(id uuid primary key,author_id uuid,content text);
      create table public.rooms(id uuid primary key default gen_random_uuid(),name text,created_by uuid);
      create table public.room_messages(id uuid primary key default gen_random_uuid(),room_id uuid,author_id uuid);
      create table public.reports(id text primary key,reporter_id text not null,target_type text not null check(target_type in ('post','room')),target_id text not null,reason text not null,status text not null default 'pending',created_at timestamptz not null default now());
      insert into auth.users values('${user}','u@x.com');insert into public.profiles values('${user}','U');insert into public.posts values('${post}','${user}','oi');grant select on public.posts,public.rooms to authenticated;create policy feed_read on public.posts for select using(true);create policy rooms_read on public.rooms for select using(true);`);
    await db.exec(readFileSync(new URL('../supabase/moderation.sql', import.meta.url), 'utf8'));
    await db.exec(readFileSync(new URL('../supabase/admin-moderation.sql', import.meta.url), 'utf8'));
    await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);
      insert into public.reports(id,reporter_id,target_type,target_id,reason) values('40000000-0000-4000-8000-000000000001','${user}','post','${post}','motivo ok');`);
    assert.equal((await db.query('select id from public.reports')).rows.length, 1);
    await assert.rejects(() => db.exec(`insert into public.reports(id,reporter_id,target_type,target_id,reason) values('x2','${user}','post','${'9'.repeat(8)}-0000-4000-8000-000000000000','alvo inexistente')`), /row-level security/i);
  } finally { await db.close(); }
});

test('painel não quebra: toda consulta falhando (uuid = text) e Auth fora do ar viram fallback vazio com causa no log', async () => {
  const data = await import('../lib/admin/data');
  const pgError = {code: '42883', message: 'operator does not exist: uuid = text', hint: 'No operator matches the given name and argument types.'};
  const query: any = new Proxy(function () {}, { // eslint-disable-line @typescript-eslint/no-explicit-any
    get: (_, key) => key === 'then' ? (resolve: (value: unknown) => void) => resolve({data: null, error: pgError, count: null}) : () => query,
    apply: () => query,
  });
  const client: any = { // eslint-disable-line @typescript-eslint/no-explicit-any
    from: () => query,
    storage: {from: () => ({createSignedUrls: async () => { throw new Error('storage fora do ar'); }})},
    auth: {admin: {listUsers: async () => { throw new Error('auth fora do ar'); }, getUserById: async () => { throw new Error('auth fora do ar'); }}},
  };
  const logged: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => { logged.push(args.map(String).join(' ')); };
  try {
    const dash = await data.dashboard(client);
    assert.equal(dash.metrics.accounts, 0);
    assert.equal(dash.metrics.reports, null);
    assert.equal(dash.tablesMissing, true);
    assert.deepEqual(await data.accounts(client), []);
    assert.deepEqual(await data.reportQueue(client), []);
    assert.deepEqual(await data.verificationQueue(client), []);
    assert.deepEqual(await data.teenAccounts(client), []);
    assert.deepEqual(await data.liveRooms(client), []);
    assert.equal(await data.appealList(client), null);
    assert.equal(await data.lgpdList(client), null);
    assert.equal(await data.monetizationData(client), null);
    assert.equal(await data.incidentList(client), null);
    assert.equal(await data.logList(client, {}), null);
    assert.equal(await data.accountDetail(client, '10000000-0000-4000-8000-000000000001'), null);
  } finally { console.error = original; }
  assert.ok(logged.some(line => line.includes('código 42883') && line.includes('uuid = text')), 'a causa exata do Postgres vai para o log');
  assert.ok(logged.some(line => line.includes('auth fora do ar')), 'exceções do Auth vão para o log');
});

test('erros do admin: mensagem real ligada ao digest e respostas fora do formato viram texto técnico exato', async () => {
  const store = await import('../lib/admin/error-store');
  assert.equal(store.isAdminPath('/admin'), true);
  assert.equal(store.isAdminPath('/admin?tab=logs'), true);
  assert.equal(store.isAdminPath('/api/admin/reports'), true);
  assert.equal(store.isAdminPath('/administrar'), false);
  assert.equal(store.isAdminPath('/feed'), false);
  const original = console.error; console.error = () => {};
  try {
    const failure = Object.assign(new Error('operator does not exist: uuid = text'), {digest: 'abc123'});
    await store.captureAdminError(failure, '/admin', 'render');
    const [found] = await store.findAdminError('abc123');
    assert.equal(found.message, 'operator does not exist: uuid = text');
    assert.equal(found.path, '/admin');
  } finally { console.error = original; }

  const {callAdmin} = await import('../components/admin/admin-ui');
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response('<html><body><h1>Internal Server Error</h1></body></html>', {status: 500, statusText: 'Internal Server Error'})) as typeof fetch;
    const html = await callAdmin('/api/admin/reports');
    assert.equal(html.ok, false);
    assert.match(String(html.message), /^HTTP 500 Internal Server Error: Internal Server Error/);
    globalThis.fetch = (async () => Response.json({ok: false, message: 'Erro no servidor: código 42883'}, {status: 500})) as typeof fetch;
    assert.equal((await callAdmin('/api/admin/reports')).message, 'Erro no servidor: código 42883');
    globalThis.fetch = (async () => { throw new TypeError('fetch failed'); }) as typeof fetch;
    assert.match(String((await callAdmin('/api/admin/reports')).message), /fetch failed/);
  } finally { globalThis.fetch = realFetch; }
});

test('fronteira servidor/cliente: Server Components só importam componentes (ou tipos) de arquivos "use client"', async () => {
  const {readdirSync, statSync, existsSync} = await import('node:fs');
  const {join, dirname, resolve} = await import('node:path');
  const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
  const isClient = (file: string) => /^\s*['"]use client['"]/.test(readFileSync(file, 'utf8'));
  const resolveImport = (from: string, spec: string) => {
    const base = resolve(dirname(from), spec);
    return [base, `${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')].find(path => existsSync(path) && statSync(path).isFile());
  };
  const isComponent = (name: string) => /^[A-Z]/.test(name) && /[a-z]/.test(name);
  const problems: string[] = [];
  // app/ (páginas, layouts e rotas) e lib/admin/ são sempre servidor; outros lib/ podem ser só do navegador.
  for (const file of [...walk(join(root, 'app')), ...walk(join(root, 'lib', 'admin'))].filter(file => !isClient(file))) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/^import\s+(?!type\b)(.+?)\s+from\s+'(\.[^']+)';/gm)) {
      const target = resolveImport(file, match[2]);
      if (!target || !isClient(target)) continue;
      const named = /\{([^}]*)\}/.exec(match[1])?.[1] ?? '';
      for (const raw of named.split(',').map(part => part.trim()).filter(Boolean)) {
        if (raw.startsWith('type ')) continue;
        const name = raw.split(/\s+as\s+/)[0];
        if (!isComponent(name)) problems.push(`${file.slice(root.length)} importa "${name}" de ${match[2]} ('use client')`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
