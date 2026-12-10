import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('Postgres: códigos privados, cooldown de reenvio, 5 tentativas e confirmação única', async () => {
  const db = new PGlite();
  const user = '10000000-0000-4000-8000-000000000001';
  const hash = (c: string) => c.repeat(64).slice(0, 64);
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create table public.profiles(id uuid primary key);
      insert into auth.users values('${user}','Pessoa@Email.com',null);insert into profiles values('${user}');`);
    await db.exec(readFileSync(new URL('../supabase/email-verifications.sql', import.meta.url), 'utf8'));
    await db.exec('set role anon;');
    await assert.rejects(() => db.exec('select * from email_verifications'), /permission denied/i);
    await assert.rejects(() => db.exec(`select apollux_auth_user_by_email('pessoa@email.com')`), /permission denied/i);
    await db.exec('reset role;set role service_role;');
    const lookup = await db.query<{id: string; confirmed: boolean}>(`select * from apollux_auth_user_by_email('pessoa@email.com')`);
    assert.deepEqual(lookup.rows[0], {id: user, confirmed: false});
    const store = async (h: string) => (await db.query<{wait: number}>(`select apollux_store_email_code('pessoa@email.com','${user}','${h}') as wait`)).rows[0].wait;
    const check = async (h: string) => (await db.query<{status: string; user_id: string | null}>(`select * from apollux_check_email_code('pessoa@email.com','${h}')`)).rows[0];
    assert.equal(await store(hash('a')), 0);
    assert.ok(await store(hash('b')) > 0, 'reenvio antes de 60 s é barrado');
    assert.equal((await check(hash('z'))).status, 'invalid');
    assert.deepEqual(await check(hash('a')), {status: 'ok', user_id: user});
    assert.equal((await check(hash('a'))).status, 'missing', 'código só vale uma vez');
    await db.exec(`reset role;update email_verifications set sent_at=now()-interval '2 minutes';set role service_role;`);
    assert.equal(await store(hash('c')), 0);
    for (let i = 0; i < 5; i++) assert.equal((await check(hash('z'))).status, 'invalid');
    assert.equal((await check(hash('c'))).status, 'locked', 'após 5 erros nem o código certo passa');
    await db.exec(`reset role;update email_verifications set sent_at=now()-interval '2 minutes',expires_at=now()-interval '1 second';set role service_role;`);
    assert.equal((await check(hash('c'))).status, 'expired');
  } finally { await db.close(); }
});
