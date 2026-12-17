'use client';
import {useCallback,useEffect,useId,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {AnimatePresence,motion} from 'motion/react';
import {ArrowLeft,Camera,Check,ImagePlus,X} from 'lucide-react';
import {supabase} from '../../lib/supabase';
import {isAllowedProfileImage} from '../../lib/profile';
import {blobToDataUrl,cleanUsername,saveProfileMedia,savePendingProfile,usernamePattern,usernameTaken} from '../../lib/pending-profile';
import CropFrame,{initialCrop,renderCrop,type Crop} from './crop-frame';
import CodeStep from './code-step';
import OAuthButton from './oauth-button';
import {spring} from './stagger';
import {authMessage} from './auth-messages';
import TermsReader from './terms-reader';
import {TERMS_VERSION} from '../legal/legal-content';
import AgeFields,{ageError,agePayload,emptyAge,type AgeValue} from '../legal/age-fields';
import KindFields,{emptyKind,kindPayload,type KindValue} from '../legal/kind-fields';
import {checkKind} from '../../lib/account-kind';
import {rememberTermsConsent} from '../../lib/terms-consent';

type Picked = {file: File; src: string; crop: Crop} | null;
type Step = 1 | 2 | 3;
class StepError extends Error {}
const steps = {initial: (dir: number) => ({opacity: 0, x: dir * 36}), animate: {opacity: 1, x: 0}, exit: (dir: number) => ({opacity: 0, x: dir * -36})};
const titles: Record<Step, string> = {1: 'Crie sua conta', 2: 'Monte seu perfil', 3: 'Confirme seu e-mail'};
const backToForm = ['email_exists', 'user_already_exists', 'weak_password', 'email_address_invalid', 'validation_failed', 'terms_required', 'birth_date_invalid', 'age_blocked', 'guardian_invalid', 'kind_invalid'];

export default function SignupModal({open, onClose}: {open: boolean; onClose: () => void}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const media = useRef<{avatar: Blob | null; banner: Blob | null}>({avatar: null, banner: null});
  const [step, setStep] = useState<Step>(1), [direction, setDirection] = useState(1);
  const [name, setName] = useState(''), [username, setUsername] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [age, setAge] = useState<AgeValue>(emptyAge), [kind, setKind] = useState<KindValue>(emptyKind);
  const personal = kind.kind === 'personal';
  const [avatar, setAvatar] = useState<Picked>(null), [banner, setBanner] = useState<Picked>(null);
  const [busy, setBusy] = useState(false), [checking, setChecking] = useState(false), [message, setMessage] = useState(''), [done, setDone] = useState(''), [goFeed, setGoFeed] = useState(false);
  const [verify, setVerify] = useState({retryAfter: 60, notice: ''});
  // Aceite obrigatório: só marca depois de ler os Termos até o fim no leitor.
  const [termsRead, setTermsRead] = useState(false), [accepted, setAccepted] = useState(false), [reading, setReading] = useState(false), [consentMissing, setConsentMissing] = useState(false);
  const closeReader = useCallback(() => setReading(false), []);
  const agree = useCallback(() => { setTermsRead(true); setAccepted(true); setConsentMissing(false); setReading(false); rememberTermsConsent(true); }, []);
  function toggleConsent() {
    if (!termsRead) { setReading(true); return; }
    rememberTermsConsent(!accepted); setAccepted(!accepted); setConsentMissing(false);
  }

  const close = useCallback(() => { if (!busy && !reading) onClose(); }, [busy, reading, onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => (panel.current?.querySelector<HTMLElement>('input') ?? panel.current?.querySelector<HTMLElement>('button'))?.focus(), 60);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus?.(); };
  }, [open, close]);
  // Revoga a URL da prévia só quando a imagem é trocada ou o modal desmonta (não a cada ajuste de zoom/arraste).
  const avatarSrc = avatar?.src, bannerSrc = banner?.src;
  useEffect(() => () => { if (avatarSrc) URL.revokeObjectURL(avatarSrc); }, [avatarSrc]);
  useEffect(() => () => { if (bannerSrc) URL.revokeObjectURL(bannerSrc); }, [bannerSrc]);

  function go(next: Step, notice = '') { setDirection(next > step ? 1 : -1); setStep(next); setMessage(notice); }
  async function nextStep(event: FormEvent) {
    event.preventDefault();
    if (!accepted) { setConsentMissing(true); return setMessage('Para criar a conta, leia e aceite os Termos e a Política de Privacidade.'); }
    const handle = cleanUsername(username);
    if (!name.trim()) return setMessage('Informe seu nome.');
    if (!usernamePattern.test(handle)) return setMessage('O @username precisa ter de 3 a 24 letras minúsculas, números ou _.');
    if (password.length < 8) return setMessage('Escolha uma senha com pelo menos 8 caracteres.');
    const ageProblem = ageError(age, email, personal);
    if (ageProblem) return setMessage(ageProblem);
    const kindProblem = checkKind(kindPayload(kind), age.birthDate);
    if (typeof kindProblem === 'string') return setMessage(kindProblem);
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
    const next = {file, src: URL.createObjectURL(file), crop: initialCrop};
    if (kind === 'avatar') setAvatar(next); else setBanner(next);
  }
  const setAvatarCrop = useCallback((crop: Crop) => setAvatar(value => value && {...value, crop}), []);
  const setBannerCrop = useCallback((crop: Crop) => setBanner(value => value && {...value, crop}), []);

  async function crop(picked: Picked, out: {w: number; h: number}, label: string) {
    if (!picked) return null;
    try { return await renderCrop(picked.file, picked.crop, out); }
    catch { throw new StepError(`Não foi possível preparar ${label}. Escolha outra imagem (JPG, PNG ou WebP) ou continue sem ela.`); }
  }

  /** Cria a conta pelo servidor (sem o e-mail nativo do Supabase) e abre a etapa do código de 6 dígitos. */
  async function finish() {
    if (!supabase || busy) return;
    setBusy(true); setMessage('');
    const displayName = name.trim(), handle = cleanUsername(username), address = email.trim().toLowerCase();
    try {
      media.current = {avatar: await crop(avatar, {w: 400, h: 400}, 'a foto de perfil'), banner: await crop(banner, {w: 1500, h: 500}, 'a capa')};
      let response: Response;
      try {
        response = await fetch('/api/auth/signup', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({email: address, password, name: displayName, username: handle, acceptedTerms: TERMS_VERSION, ...agePayload(age, personal), ...kindPayload(kind)})});
      } catch (thrown) {
        console.error('[cadastro] falha de rede ao criar conta', thrown);
        throw new StepError('Sem conexão com o servidor de contas. Confira sua internet e tente novamente.');
      }
      const result = await response.json().catch(() => ({})) as {ok?: boolean; code?: string; message?: string; retryAfter?: number};
      if (!response.ok || !result.ok) {
        const text = result.message || `Não foi possível criar a conta. (HTTP ${response.status})`;
        if (backToForm.includes(result.code || '')) go(1, text); else setMessage(text);
        return;
      }
      setEmail(address);
      setVerify({retryAfter: result.retryAfter ?? 60, notice: result.message || ''});
      go(3);
    } catch (error) {
      if (!(error instanceof StepError)) console.error('[cadastro] falha inesperada', error);
      setMessage(error instanceof StepError ? error.message : `Algo deu errado ao criar a conta. (${error instanceof Error ? error.message : String(error)})`);
    } finally { setBusy(false); }
  }

  /** Código confirmado: entra com a senha digitada, aplica capa e foto e só então segue para o feed. */
  async function verified() {
    if (!supabase) return;
    const displayName = name.trim(), handle = cleanUsername(username), {avatar: avatarBlob, banner: bannerBlob} = media.current;
    const {data, error} = await supabase.auth.signInWithPassword({email, password}).catch(thrown => ({data: {user: null}, error: thrown as Error & {code?: string}}));
    if (error || !data.user) {
      const stored = savePendingProfile({email, username: handle, displayName, avatar: avatarBlob ? await blobToDataUrl(avatarBlob) : null, banner: bannerBlob ? await blobToDataUrl(bannerBlob) : null});
      setPassword('');
      setDone(`E-mail confirmado! Não deu para entrar automaticamente agora (${authMessage(error && 'code' in error ? error.code : undefined)}). Depois, entre com sua senha na tela inicial${stored ? ': seu perfil é montado nesse primeiro acesso.' : '.'}`);
      return;
    }
    setPassword('');
    const saved = await saveProfileMedia(supabase, data.user.id, {displayName, username: handle, avatar: avatarBlob, banner: bannerBlob});
    if (!saved.ok) { setDone(`Sua conta foi confirmada, mas ${saved.message} Você pode ajustar isso depois em Editar perfil.`); setGoFeed(true); return; }
    if (saved.usernameLost) { setDone(`Sua conta foi confirmada, mas @${handle} foi escolhido por outra pessoa agora há pouco. Defina outro @username em Editar perfil.`); setGoFeed(true); return; }
    window.location.replace('/feed');
  }

  return <AnimatePresence>{open && <motion.div className="signup-backdrop" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <motion.div ref={panel} className="signup-panel" role="dialog" aria-modal="true" aria-labelledby={id + '-title'} initial={{opacity: 0, y: 26, scale: .97}} animate={{opacity: 1, y: 0, scale: 1}} exit={{opacity: 0, y: 16, scale: .98}} transition={spring}>
      <header className="signup-head">
        {step === 2 && !done ? <button type="button" className="signup-icon" aria-label="Voltar para seus dados" disabled={busy} onClick={() => go(1)}><ArrowLeft size={18}/></button> : <span className="signup-step-dot" aria-hidden="true"/>}
        <div><h2 id={id + '-title'}>{done ? 'Quase lá' : titles[step]}</h2>{!done && <p>Etapa {step} de 3</p>}</div>
        <button type="button" className="signup-icon" aria-label="Fechar cadastro" disabled={busy} onClick={close}><X size={18}/></button>
      </header>
      {!done && <div className="signup-progress" aria-hidden="true"><motion.span animate={{width: `${(step / 3) * 100}%`}} transition={spring}/></div>}
      <div className="signup-body">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          {done ? <motion.div key="done" className="signup-done" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring}>
              <p role="status">{done}</p>
              {goFeed ? <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} onClick={() => window.location.replace('/feed')}>Ir para o feed</motion.button>
                : <motion.button type="button" className="auth-submit" whileTap={{scale: .97}} onClick={onClose}>Voltar para o login</motion.button>}
            </motion.div>
          : step === 1 ? <motion.form key="step1" className="signup-fields" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring} onSubmit={nextStep} noValidate>
              <div className={`signup-consent${accepted ? ' is-on' : ''}${consentMissing ? ' is-missing' : ''}`}>
                <button type="button" role="checkbox" aria-checked={accepted} aria-labelledby={id + '-consent'} aria-describedby={id + '-consent-help'} className="signup-check" onClick={toggleConsent}>{accepted && <Check size={15} strokeWidth={3}/>}</button>
                <div>
                  <p id={id + '-consent'}>Li e concordo com os <button type="button" className="signup-read" onClick={() => setReading(true)}>Termos de Uso e a Política de Privacidade</button> do Apollux.</p>
                  <small id={id + '-consent-help'}>{termsRead ? 'Leitura concluída.' : 'Obrigatório. Abra e leia até o fim para liberar.'}</small>
                </div>
              </div>
              <div className="auth-oauth-row">
                <OAuthButton provider="google" disabled={checking || !accepted} onError={setMessage}/>
                <OAuthButton provider="discord" disabled={checking || !accepted} onError={setMessage}/>
                <OAuthButton provider="twitch" disabled={checking || !accepted} onError={setMessage}/>
              </div>
              <small className="signup-google-hint">Com Google, Discord ou Twitch, nome, foto e @username vêm da sua conta. Dá para trocar quando quiser em Editar perfil.</small>
              <div className="auth-or" aria-hidden="true"><span/>ou com e-mail<span/></div>
              <KindFields id={id} value={kind} onChange={setKind}/>
              <label htmlFor={id + '-name'}>{kind.kind === 'business' ? 'Nome da conta (empresa ou marca)' : kind.kind === 'managed_minor' ? 'Seu nome completo (responsável)' : 'Nome completo'}</label>
              <input id={id + '-name'} value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="Como a galera vai te chamar" required/>
              <label htmlFor={id + '-user'}>@username</label>
              <div className="signup-handle"><span aria-hidden="true">@</span><input id={id + '-user'} value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, ''))} maxLength={25} autoComplete="username" placeholder="seu_nome" aria-describedby={id + '-user-help'} required/></div>
              <small id={id + '-user-help'}>3 a 24 letras minúsculas, números ou _.</small>
              <label htmlFor={id + '-email'}>E-mail</label>
              <input id={id + '-email'} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="voce@email.com" required/>
              <label htmlFor={id + '-pass'}>Senha</label>
              <input id={id + '-pass'} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} maxLength={72} autoComplete="new-password" placeholder="Pelo menos 8 caracteres" required/>
              <AgeFields id={id} value={age} onChange={setAge} personal={personal} onActor={() => { setKind({...kind, kind: 'managed_minor'}); setAge(emptyAge); setMessage(''); }}/>
              {message && <p className="form-message" role="alert">{message}</p>}
              <motion.button className="auth-submit" whileTap={{scale: .97}} disabled={checking || !supabase || !email.trim() || !accepted}>{checking ? 'Conferindo @username…' : 'Continuar'}</motion.button>
            </motion.form>
          : step === 2 ? <motion.div key="step2" className="signup-visual" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring}>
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
            </motion.div>
          : <motion.div key="step3" variants={steps} custom={direction} initial="initial" animate="animate" exit="exit" transition={spring}>
              <CodeStep email={email} retryAfter={verify.retryAfter} notice={verify.notice} busyLabel="Montando seu perfil…" onVerified={verified}/>
            </motion.div>}
        </AnimatePresence>
      </div>
      <AnimatePresence>{reading && <TermsReader read={termsRead} onAgree={agree} onClose={closeReader}/>}</AnimatePresence>
    </motion.div>
  </motion.div>}</AnimatePresence>;
}
