import type {Metadata} from 'next';
import Mark from '../components/mark';
import {Stagger,StaggerItem} from '../components/landing/stagger';
import Showcase from '../components/landing/showcase';
import AuthCard from '../components/landing/auth-card';
import {loadCultureArt} from '../lib/landing-art';
import './landing.css';

// Capas do catálogo renovadas a cada hora.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Apollux — onde ideias, sons e histórias ganham palco',
  description: 'Comunidade de cultura pop: poste, ouça no Disco Voador, entre em Salas ao Vivo e crie com a Apollux AI.',
};

export default async function Home() {
  const art = await loadCultureArt();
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
      <Showcase art={art}/>
    </main>
    <footer className="ax-footer"><span>Apollux © {new Date().getFullYear()}</span><small className="ax-credits">Capas: TMDB, Spotify, Google Books e Open Library. Retratos via Wikimedia Commons: <a href="https://commons.wikimedia.org/wiki/File:Portrait_of_a_smiling_black_male_model_on_blue_background.jpg">Faceofinternet</a> e <a href="https://commons.wikimedia.org/wiki/File:Young_man_with_hoodie.jpg">Rezasaad.art</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0">CC BY-SA 4.0</a>), rawpixel, Jeremy Bishop e Petr Kratochvil (CC0).</small><nav aria-label="Links legais"><a href="/privacidade">Privacidade</a><a href="/termos">Termos</a></nav></footer>
  </div>;
}
