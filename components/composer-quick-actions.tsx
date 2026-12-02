'use client';
import {useEffect, useRef, useState} from 'react';
import {Disc3, Plus, Sparkles, X} from 'lucide-react';
import {type Track} from '../lib/vibe';
import {postCategories, type PostCategory} from '../lib/post-composer';
import {useMusic} from './music-provider';

export default function ComposerQuickActions({draft, category, track, onTrack, onDraft, disabled}: {
  draft: string;
  category: PostCategory;
  track: Track | null;
  onTrack: (track: Track | null) => void;
  onDraft: (draft: string) => void;
  disabled: boolean;
}) {
  const music = useMusic();
  const [idea, setIdea] = useState<{text: string; local: boolean} | null>(null);
  const [loading, setLoading] = useState(false);
  const [chooseTrack, setChooseTrack] = useState(false);
  const aiButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (window.location.hash === '#apollux-ai') aiButton.current?.focus();
  }, []);

  async function suggest() {
    setIdea(null);
    setLoading(true);
    const label = postCategories.find(item => item.id === category)?.label || 'Geral';
    try {
      const response = await fetch('/api/feed/idea', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({draft, category: label}),
        signal: AbortSignal.timeout(9000),
      });
      const data = await response.json();
      if (!response.ok || typeof data.suggestion !== 'string') throw new Error('Sugestão indisponível');
      setIdea({text: data.suggestion, local: false});
    } catch {
      const question = category === 'music' ? 'Qual música virou a trilha do seu dia?'
        : category === 'general' ? 'Qual descoberta recente você indicaria para todo mundo?'
        : `Qual foi sua melhor descoberta em ${label.replace(/^\S+\s/, '')} ultimamente?`;
      const combined = draft.trim() ? `${draft.trim()}\n\n${question}` : question;
      setIdea({text: Array.from(combined).length <= 500 ? combined : question, local: true});
    } finally {setLoading(false);}
  }

  return <div className="composer-extras">
    <button type="button" className="composer-chip" disabled={disabled} aria-expanded={chooseTrack} onClick={() => setChooseTrack(!chooseTrack)}>
      <Disc3 size={16}/> Música
    </button>
    <button ref={aiButton} type="button" id="apollux-ai" className="composer-chip composer-ai" disabled={disabled || loading} onClick={() => void suggest()}>
      <Sparkles size={16}/> {loading ? 'Pensando…' : 'Apollux AI'}
    </button>
    {track && <div className="composer-extra-panel">
      <span>Faixa vinculada <strong>{track.name}</strong></span>
      <button type="button" disabled={disabled} onClick={() => onTrack(null)} aria-label="Remover música"><X size={16}/></button>
    </div>}
    {chooseTrack && <div className="composer-extra-panel">
      <button type="button" disabled={disabled} onClick={music.openPlayer}><Disc3 size={16}/> Abrir Disco Voador</button>
      {music.track && <button type="button" disabled={disabled} onClick={() => {onTrack(music.track); setChooseTrack(false);}}><Plus size={16}/> Vincular {music.track.name}</button>}
    </div>}
    {idea && <div className="composer-extra-panel composer-suggestion" role="status">
      <strong>{idea.local ? 'Ideia rápida · IA indisponível' : 'Sugestão da Apollux AI'}</strong>
      <p>{idea.text}</p>
      <button type="button" disabled={disabled} onClick={() => {onDraft(idea.text); setIdea(null);}}>Usar sugestão</button>
      <button type="button" onClick={() => setIdea(null)}>Dispensar</button>
    </div>}
  </div>;
}
