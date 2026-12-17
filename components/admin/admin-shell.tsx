'use client';
import Link from 'next/link';
import {motion} from 'motion/react';
import {Activity, BadgeCheck, Banknote, FileLock2, Flag, Gavel, LayoutGrid, Radio, ScrollText, ShieldAlert, Users} from 'lucide-react';
import {LiveRefresh} from './admin-ui';

export const TABS = [
  {group: 'Visão geral', items: [{id: 'painel', label: 'Painel', icon: LayoutGrid}]},
  {group: 'Pessoas', items: [{id: 'contas', label: 'Contas', icon: Users}, {id: 'verificacoes', label: 'Verificações', icon: BadgeCheck}]},
  {group: 'Moderação', items: [{id: 'denuncias', label: 'Denúncias', icon: Flag}, {id: 'salas', label: 'Salas ao vivo', icon: Radio}, {id: 'contestacoes', label: 'Contestações', icon: Gavel}]},
  {group: 'Jurídico', items: [{id: 'lgpd', label: 'Pedidos LGPD', icon: FileLock2}, {id: 'monetizacao', label: 'Monetização', icon: Banknote}, {id: 'anpd', label: 'Incidentes ANPD', icon: ShieldAlert}]},
  {group: 'Auditoria', items: [{id: 'logs', label: 'Logs do sistema', icon: ScrollText}]},
] as const;
export type TabId = (typeof TABS)[number]['items'][number]['id'];
export const TAB_IDS = TABS.flatMap(group => group.items.map(item => item.id)) as TabId[];

export default function AdminShell({tab, counts, staff, children}: {tab: TabId; counts: Partial<Record<TabId, number | null>>; staff: {email: string; role: string}; children: React.ReactNode}) {
  return <div className="adm">
    <aside className="adm-side">
      <Link href="/admin" className="adm-brand"><span className="adm-dot" aria-hidden="true"/>apollux<small>estúdio de controle</small></Link>
      <nav aria-label="Seções do painel">
        {TABS.map(group => <div key={group.group} className="adm-nav-group">
          <p>{group.group}</p>
          {group.items.map(item => {
            const Icon = item.icon, active = item.id === tab, count = counts[item.id];
            return <Link key={item.id} href={`/admin?tab=${item.id}`} className={`adm-nav-item${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
              {active && <motion.span layoutId="adm-pill" className="adm-nav-pill" transition={{type: 'spring', stiffness: 520, damping: 40}}/>}
              <Icon size={18} aria-hidden="true"/><span>{item.label}</span>
              {count ? <b aria-label={`${count} pendentes`}>{count > 99 ? '99+' : count}</b> : null}
            </Link>;
          })}
        </div>)}
      </nav>
      <div className="adm-me">
        <Activity size={16} aria-hidden="true"/>
        <span><strong>{staff.email}</strong><small>{staff.role === 'admin' ? 'Administração' : staff.role === 'legal' ? 'Jurídico' : 'Moderação'}</small></span>
      </div>
      <Link href="/feed" className="adm-exit">Voltar ao app</Link>
    </aside>
    <main className="adm-main" id="conteudo">
      <div className="adm-topline"><LiveRefresh/></div>
      {children}
    </main>
  </div>;
}
