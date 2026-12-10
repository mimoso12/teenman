'use client';
import {useEffect,useState} from 'react';
import {BookOpen,Clapperboard,Music2,Search,X} from 'lucide-react';
import {normalizePinned,type PinnedItem,type PinnedKind} from '../lib/profile-culture';

const kinds:{id:PinnedKind;label:string;icon:typeof Music2;placeholder:string}[]=[
  {id:'music',label:'Música',icon:Music2,placeholder:'Busque uma música ou artista'},
  {id:'movie',label:'Filme ou série',icon:Clapperboard,placeholder:'Busque um filme ou série'},
  {id:'book',label:'Livro',icon:BookOpen,placeholder:'Busque um livro ou autor'},
];

async function search(kind:PinnedKind,query:string,signal:AbortSignal):Promise<PinnedItem[]>{
  if(kind==='music'){
    const data=await (await fetch(`/api/spotify/search?${new URLSearchParams({q:query})}`,{signal})).json();
    return (Array.isArray(data.tracks)?data.tracks:[]).map((t:Record<string,unknown>)=>normalizePinned({kind,id:t.id,title:t.name,subtitle:t.artist,cover:t.albumCover||t.cover})).filter(Boolean);
  }
  if(kind==='movie'){
    const data=await (await fetch(`/api/tmdb?${new URLSearchParams({query,page:'1',filter:'movie'})}`,{signal})).json();
    return (Array.isArray(data.items)?data.items:[]).map((m:Record<string,unknown>)=>normalizePinned({kind,id:`${m.mediaType}-${m.id}`,title:m.title,subtitle:[m.mediaType==='tv'?'Série':'Filme',m.year].filter(Boolean).join(', '),cover:m.posterUrl})).filter(Boolean);
  }
  const data=await (await fetch(`/api/books?${new URLSearchParams({query})}`,{signal})).json();
  return (Array.isArray(data.results)?data.results:[]).map((b:Record<string,unknown>)=>normalizePinned({kind,id:b.id,title:b.title,subtitle:Array.isArray(b.authors)?b.authors.join(', '):'',cover:b.thumbnail})).filter(Boolean);
}

/** Escolhe a música, o filme ou o livro fixado no card "Vibe" do perfil. */
export default function ProfilePinPicker({value,onChange,disabled}:{value:PinnedItem|null;onChange:(item:PinnedItem|null)=>void;disabled?:boolean}){
  const [kind,setKind]=useState<PinnedKind>(value?.kind||'music'),[query,setQuery]=useState('');
  const [results,setResults]=useState<PinnedItem[]>([]),[state,setState]=useState<'idle'|'loading'|'error'>('idle');
  useEffect(()=>{
    const term=query.trim();if(term.length<2){setResults([]);setState('idle');return;}
    const controller=new AbortController();
    const timer=setTimeout(()=>{setState('loading');search(kind,term,controller.signal).then(items=>{setResults(items.slice(0,6));setState('idle');}).catch(()=>{if(!controller.signal.aborted){setResults([]);setState('error');}});},400);
    return()=>{clearTimeout(timer);controller.abort();};
  },[kind,query]);
  const current=kinds.find(item=>item.id===kind)!;
  return <fieldset className="pf-pin" disabled={disabled}>
    <legend>Sua vibe fixada</legend>
    {value&&<div className="pf-pin-current">
      {value.cover?<img src={value.cover} alt="" referrerPolicy="no-referrer"/>:<span aria-hidden="true"/>}
      <span><strong>{value.title}</strong>{value.subtitle&&<small>{value.subtitle}</small>}</span>
      <button type="button" onClick={()=>onChange(null)} aria-label={`Remover ${value.title} do perfil`}><X size={16}/></button>
    </div>}
    <div className="pf-pin-kinds" role="radiogroup" aria-label="Tipo do item fixado">
      {kinds.map(item=>{const Icon=item.icon;return <button key={item.id} type="button" role="radio" aria-checked={kind===item.id} onClick={()=>{setKind(item.id);setResults([]);}}><Icon size={15}/>{item.label}</button>;})}
    </div>
    <label className="pf-pin-search"><Search size={16} aria-hidden="true"/><span className="sr-only">{current.placeholder}</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder={current.placeholder} maxLength={120}/></label>
    {state==='loading'&&<p className="pf-pin-status" role="status">Buscando…</p>}
    {state==='error'&&<p className="pf-pin-status" role="status">A busca não respondeu. Tente outro termo em instantes.</p>}
    {state==='idle'&&query.trim().length>=2&&!results.length&&<p className="pf-pin-status" role="status">Nada encontrado com esse termo.</p>}
    {results.length>0&&<ul className="pf-pin-results">{results.map(item=><li key={item.id}><button type="button" onClick={()=>{onChange(item);setQuery('');setResults([]);}}>
      {item.cover?<img src={item.cover} alt="" referrerPolicy="no-referrer"/>:<span aria-hidden="true"/>}
      <span><strong>{item.title}</strong>{item.subtitle&&<small>{item.subtitle}</small>}</span>
    </button></li>)}</ul>}
  </fieldset>;
}
