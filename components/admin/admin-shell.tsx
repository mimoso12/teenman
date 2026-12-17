'use client';
import Link from 'next/link';
import {motion} from 'motion/react';
import {Activity, BadgeCheck, Banknote, FileLock2, Flag, Gavel, LayoutGrid, Radio, ScrollText, ShieldAlert, Users} from 'lucide-react';
import {TABS, type TabId} from '../../lib/admin/constants';
import {LiveRefresh} from './admin-ui';

// Só o componente sai deste arquivo cliente: abas, IDs e tipos vivem em lib/admin/constants.ts.
const ICONS: Record<TabId, typeof LayoutGrid> = {
  painel: LayoutGrid, contas: Users, verificacoes: BadgeCheck, denuncias: Flag, salas: Radio,
  contestacoes: Gavel, lgpd: FileLock2, monetizacao: Banknote, anpd: ShieldAlert, logs: ScrollText,
};

export default function AdminShell({tab, counts, staff, children}: {tab: TabId; counts: Partial<Record<TabId, number | null>>; staff: {email: string; role: string}; children: React.ReactNode}) {
  return <div className="adm">
    <aside className="adm-side">
      <Link href="/admin" className="adm-brand"><span className="adm-dot" aria-hidden="true"/>apollux<small>estúdio de controle</small></Link>
      <nav aria-label="Seções do painel">
        {TABS.map(group => <div key={group.group} className="adm-nav-group">
          <p>{group.group}</p>
          {group.items.map(item => {
            const Icon = ICONS[item.id], active = item.id === tab, count = counts[item.id];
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
