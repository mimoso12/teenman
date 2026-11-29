import Link from 'next/link';

export const metadata = { title: 'Privacidade | Apollux' };

export default function Page() {
  return <main style={{maxWidth: 720, margin: '0 auto', padding: '3rem 1.25rem', lineHeight: 1.7}}>
    <Link href="/">Apollux</Link>
    <h1>Privacidade</h1>
    <p>O Apollux usa dados da conta para autenticação e mantém os dados do perfil, publicações, interações e denúncias para oferecer os recursos da plataforma. Publicações e informações públicas do perfil podem ser vistas por outras pessoas. Spotify e LiveKit processam dados necessários à reprodução e às salas quando você usa esses recursos. Para solicitar acesso, correção ou exclusão de dados, entre em contato.</p>
    <a href="mailto:contato@apollux.com.br">contato@apollux.com.br</a>
  </main>;
}
