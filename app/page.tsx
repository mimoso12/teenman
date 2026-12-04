import type {Metadata} from 'next';
import Mark from '../components/mark';
import {Stagger,StaggerItem} from '../components/landing/stagger';
import Showcase from '../components/landing/showcase';
import AuthCard from '../components/landing/auth-card';
import './landing.css';

export const metadata: Metadata = {
  title: 'Apollux — onde ideias, sons e histórias ganham palco',
  description: 'Comunidade de cultura pop: poste, ouça no Disco Voador, entre em Salas ao Vivo e crie com a Apollux AI.',
};

export default function Home() {
  return <div className="ax-landing">
    <header className="ax-top">
      <a className="ax-brand" href="/" aria-label="Apollux início"><Mark/><span>apollux</span></a>
    </header>
    <main className="ax-stage">
      <Stagger className="ax-copy">
        <StaggerItem><h1>Onde suas ideias, sons e histórias ganham palco.</h1></StaggerItem>
        <StaggerItem><p className="ax-sub">Uma comunidade para quem vive música, cinema, livros e games. Poste o que tá na cabeça, deixe o Disco Voador tocando, entre numa Sala ao Vivo e chame a Apollux AI quando faltar a ideia.</p></StaggerItem>
        <StaggerItem><AuthCard/></StaggerItem>
      </Stagger>
      <Showcase/>
    </main>
    <footer className="ax-footer"><span>Apollux © {new Date().getFullYear()}</span><nav aria-label="Links legais"><a href="/privacidade">Privacidade</a><a href="/termos">Termos</a></nav></footer>
  </div>;
}
