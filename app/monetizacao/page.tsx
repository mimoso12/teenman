import Link from 'next/link';
import {MonetizationContent, monetizationIndex} from '../../components/legal/monetization-content';

export const metadata = {
  title: 'Programa de Monetização | Apollux',
  description: 'Regras do Programa de Monetização do Apollux: divisão 80/20, pagamentos e regras por idade conforme o ECA, o ECA Digital e o Código Civil.',
};

export default function Page() {
  return <div className="legal-page">
    <header className="legal-top">
      <Link href="/" className="legal-brand">Apollux</Link>
      <Link href="/termos" className="legal-jump">Termos e Regras</Link>
    </header>
    <div className="legal-hero">
      <p className="legal-kicker">Para criadores</p>
      <h1>Programa de <em>monetização</em></h1>
      <p>Como ganhar dinheiro com o seu conteúdo no Apollux, quanto fica com você e o que a lei exige em cada idade.</p>
    </div>
    <div className="legal-grid">
      <nav className="legal-nav" aria-label="Índice">
        {monetizationIndex.map(part => <div key={part.id}>
          <a href={`#${part.id}`} className="legal-nav-part">{part.label}</a>
          <ol>{part.items.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
        </div>)}
      </nav>
      <main><MonetizationContent/></main>
    </div>
  </div>;
}
