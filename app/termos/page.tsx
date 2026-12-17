import Link from 'next/link';
import {LegalContent, legalIndex, TERMS_UPDATED} from '../../components/legal/legal-content';

export const metadata = {
  title: 'Termos, Privacidade e Regras | Apollux',
  description: 'Termos de Uso e Responsabilidades e Política de Privacidade do Apollux, conforme a LGPD e as orientações da ANPD.',
};

export default function Page() {
  return <div className="legal-page">
    <header className="legal-top">
      <Link href="/" className="legal-brand">Apollux</Link>
      <nav className="legal-top-links" aria-label="Documentos"><a href="#privacidade" className="legal-jump">Privacidade</a><a href="#regras" className="legal-jump">Regras</a><Link href="/monetizacao" className="legal-jump">Monetização</Link></nav>
    </header>
    <div className="legal-hero">
      <p className="legal-kicker">Atualizado em {TERMS_UPDATED}</p>
      <h1>Termos &amp; <em>responsabilidades</em></h1>
      <p>As regras do jogo e o que fazemos com seus dados. Sem juridiquês além do necessário.</p>
    </div>
    <div className="legal-grid">
      <nav className="legal-nav" aria-label="Índice">
        {legalIndex.map(part => <div key={part.id}>
          <a href={`#${part.id}`} className="legal-nav-part">{part.label}</a>
          <ol>{part.items.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
        </div>)}
      </nav>
      <main><LegalContent/></main>
    </div>
  </div>;
}
