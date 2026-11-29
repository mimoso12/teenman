import Link from 'next/link';

export const metadata = { title: 'Termos de uso | Apollux' };

export default function Page() {
  return <main style={{maxWidth: 720, margin: '0 auto', padding: '3rem 1.25rem', lineHeight: 1.7}}>
    <Link href="/">Apollux</Link>
    <h1>Termos de uso</h1>
    <p>Respeite as outras pessoas e publique apenas conteúdo que você tem direito de compartilhar. Use o botão Denunciar para comunicar conteúdo ou conduta abusiva. A plataforma pode restringir publicações e participação em salas de contas banidas. Para dúvidas sobre o uso do Apollux, entre em contato.</p>
    <a href="mailto:contato@apollux.com.br">contato@apollux.com.br</a>
  </main>;
}
