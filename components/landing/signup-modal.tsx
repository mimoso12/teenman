'use client';
import {useCallback,useEffect,useId,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {AnimatePresence,motion} from 'motion/react';
import {ArrowLeft,Camera,ImagePlus,X} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {isAllowedProfileImage} from '../../lib/profile';
import {blobToDataUrl,cleanUsername,saveProfileMedia,savePendingProfile,usernamePattern,usernameTaken} from '../../lib/pending-profile';
import CropFrame,{initialCrop,renderCrop,type Crop} from './crop-frame';
import {spring} from './stagger';
import {authMessage} from './auth-messages';

type Picked = {src: string; crop: Crop} | null;
const steps = {initial: (dir: number) => ({opacity: 0, x: dir * 36}), animate: {opacity: 1, x: 0}, exit: (dir: number) => ({opacity: 0, x: dir * -36})};

export default function SignupModal({open, onClose}: {open: boolean; onClose: () => void}) {
  const router = useRouter();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2>(1), [direction, setDirection] = useState(1);
  const [name, setName] = useState(''), [username, setUsername] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState<Picked>(null), [banner, setBanner] = useState<Picked>(null);
  const [busy, setBusy] = useState(false), [checking, setChecking] = useState(false), [message, setMessage] = useState(''), [done, setDone] = useState('');

  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => panel.current?.querySelector<HTMLElement>('input,button')?.focus(), 60);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus?.(); };
  }, [open, close]);
  useEffect(() => () => { if (avatar) URL.revokeObjectURL(avatar.src); }, [avatar]);
  useEffect(() => () => { if (banner) URL.revokeObjectURL(banner.src); }, [banner]);

  function go(next: 1 | 2) { setDirection(next > step ? 1 : -1); setStep(next); setMessage(''); }
  async function nextStep(event: FormEvent) {
    event.preventDefault();
    const handle = cleanUsername(username);
    if (!name.trim()) return setMessage('Informe seu nome.');
    if (!usernamePattern.test(handle)) return setMessage('O @username precisa ter de 3 a 24 letras minúsculas, números ou _.');
    if (password.length < 8) return setMessage('Escolha uma senha com pelo menos 8 caracteres.');
    if (!supabase) return setMessage('A conexão está indisponível. Tente novamente mais tarde.');
    setChecking(true); setMessage('');
    try { if (await usernameTaken(supabase, handle)) return setMessage(`@${handle} já está em uso. Escolha outro.`); }
    finally { setChecking(false); }
    setUsername(handle); go(2);
  }
  function pick(event: ChangeEvent<HTMLInputElement>, kind: 'avatar' | 'banner') {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!isAllowedProfileImage(file)) return setMessage('Escolha uma imagem JPG, PNG, WebP ou GIF de até 5 MB.');
    setMessage('');
    const next = {src: URL.createObjectURL(file), crop: initialCrop};
    if (kind === 'avatar') setAvatar(next); else setBanner(next);
  }
  const setAvatarCrop = useCallback((crop: Crop) => setAvatar(value => value && {...value, crop}), []);
  const setBannerCrop = useCallback((crop: Crop) => setBanner(value => value && {...value, crop}), []);

  async function finish() {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    const displayName = name.trim(), handle = cleanUsername(username), address = email.trim();
    try {
      const [avatarBlob, bannerBlob] = await Promise.all([
        avatar ? renderCrop(avatar.src, avatar.crop, {w: 400, h: 400}) : null,
        banner ? renderCrop(banner.src, banner.crop, {w: 1500, h: 500}) : null,
      ]);
      const {data, error} = await supabase.auth.signUp({email: address, password, options: {data: {display_name: displayName, username: handle}, emailRedirectTo: `${window.location.origin}/auth/callback`}});
      if (error) { setMessage(authMessage(error.code)); if (error.code === 'user_already_exists' || error.code === 'weak_password') go(1); return; }
      if (data.session && data.user) {
        const saved = await saveProfileMedia(supabase, data.user.id, {displayName, username: handle, avatar: avatarBlob, banner: bannerBlob});
        void fetch('/api/emails/welcome', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email: address, name: displayName}), keepalive: true}).catch(() => {});
        setPassword('');
        if (!saved.ok) setDone('Conta criada. Não foi possível enviar as imagens agora; você pode trocá-las no seu perfil.');
        router.replace('/feed');
        return;
      }
      savePendingProfile({email: address, username: handle, displayName, avatar: avatarBlob ? await blobToDataUrl(avatarBlob) : null, banner: bannerBlob ? await blobToDataUrl(bannerBlob) : null});
      setPassword('');
      setDone('Confira seu e-mail para confirmar o cadastro. Depois, entre com sua senha: sua capa e sua foto entram no perfil nesse primeiro acesso, neste aparelho.');
    } catch { setMessage('Sem conexão no momento. Tente novamente.'); }
    finally { setBusy(false); }
  }

  return <AnimatePresence>{open && <motion.div className="signup-backdrop" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <motion.div ref={panel} className="signup-panel" role="dialog" aria-modal="true" aria-labelledby={id + '-title'} initial={{opacity: 0, y: 26, scale: .97}} animate={{opacity: 1, y: 0, scale: 1}} exit={{opacity: 0, y: 16, scale: .98}} transition={spring}>
      <header className="signup-head">
        {step === 2 && !done ? <button type="button" className="signup-icon" aria-label="Voltar para seus dados" disabled={busy} onClick={() => go(1)}><ArrowLeft size={18}/></button> : <span className="signup-step-dot" aria-hidden="true"/>}
        <div><h2 id={id + '-title'}>{done ? 'Quase lá' : step === 1 ? 'Crie sua conta' : 'Monte seu perfil'}</h2>{!done && <p>Etapa {step} de 2</p>}</div>
        <button type="button" className="signup-icon" aria-label="Fechar cadastro" disabled={busy} onClick={close}><X size={18}/></button>
      </header>
      {!done && <div className="signup-progress" aria-hidden="true"><motion.span animate={{width: step === 1 ? '50%' : '100%'}} transition={spring}/></div>}
      <div className="signup-body">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          {done ? <motion.div key="done" className="signup-done" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring}>
              <p role="status">{done}</p>
              <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} onClick={onClose}>Voltar para o login</motion.button>
            </motion.div>
          : step === 1 ? <motion.form key="step1" className="signup-fields" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring} onSubmit={nextStep} noValidate>
              <label htmlFor={id + '-name'}>Nome completo</label>
              <input id={id + '-name'} value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Como a galera vai te chamar" required/>
              <label htmlFor={id + '-user'}>@username</label>
              <div className="signup-handle"><span aria-hidden="true">@</span><input id={id + '-user'} value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, ''))} maxLength={25} autoComplete="username" placeholder="seu_nome" aria-describedby={id + '-user-help'} required/></div>
              <small id={id + '-user-help'}>3 a 24 letras minúsculas, números ou _.</small>
              <label htmlFor={id + '-email'}>E-mail</label>
              <input id={id + '-email'} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="voce@email.com" required/>
              <label htmlFor={id + '-pass'}>Senha</label>
              <input id={id + '-pass'} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Pelo menos 8 caracteres" required/>
              {message && <p className="form-message" role="alert">{message}</p>}
              <p className="signup-legal">Ao continuar, você aceita os <a href="/termos" target="_blank">Termos</a> e a <a href="/privacidade" target="_blank">Privacidade</a> do Apollux.</p>
              <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={checking || !supabase || !email.trim()}>{checking ? 'Conferindo @username…' : 'Continuar'}</motion.button>
            </motion.form>
          : <motion.div key="step2" className="signup-visual" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring}>
              <div className="profile-preview">
                <CropFrame className="crop-banner" src={banner?.src || null} crop={banner?.crop || initialCrop} onCrop={setBannerCrop} label="Capa do perfil" empty={<span className="crop-empty"><ImagePlus size={20}/> Sua capa</span>}/>
                <CropFrame className="crop-avatar" src={avatar?.src || null} crop={avatar?.crop || initialCrop} onCrop={setAvatarCrop} label="Foto de perfil" empty={<span className="crop-empty"><Camera size={20}/></span>}/>
                <div className="profile-preview-name"><strong>{name.trim() || 'Seu nome'}</strong><span>@{cleanUsername(username)}</span></div>
              </div>
              <div className="crop-controls">
                <div className="crop-control">
                  <label className="crop-pick"><ImagePlus size={16}/>{banner ? 'Trocar capa' : 'Escolher capa'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => pick(event, 'banner')} disabled={busy}/></label>
                  {banner && <><label className="sr-only" htmlFor={id + '-bz'}>Zoom da capa</label><input id={id + '-bz'} className="crop-zoom" type="range" min={1} max={3} step={.01} value={banner.crop.zoom} onChange={e => setBannerCrop({...banner.crop, zoom: Number(e.target.value)})} disabled={busy}/></>}
                </div>
                <div className="crop-control">
                  <label className="crop-pick"><Camera size={16}/>{avatar ? 'Trocar foto' : 'Escolher foto'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => pick(event, 'avatar')} disabled={busy}/></label>
                  {avatar && <><label className="sr-only" htmlFor={id + '-az'}>Zoom da foto</label><input id={id + '-az'} className="crop-zoom" type="range" min={1} max={3} step={.01} value={avatar.crop.zoom} onChange={e => setAvatarCrop({...avatar.crop, zoom: Number(e.target.value)})} disabled={busy}/></>}
                </div>
              </div>
              <p className="crop-hint">{avatar || banner ? 'Arraste as imagens para enquadrar e use o zoom.' : 'Capa e foto são opcionais: dá para escolher depois no seu perfil.'}</p>
              {message && <p className="form-message" role="alert">{message}</p>}
              <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} disabled={busy || !supabase} onClick={() => void finish()}>{busy ? 'Criando conta…' : 'Criar minha conta'}</motion.button>
            </motion.div>}
        </AnimatePresence>
      </div>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}
