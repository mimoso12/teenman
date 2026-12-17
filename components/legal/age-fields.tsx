'use client';
import {ageFrom,ageGroup,blockedMessage,LINK_AGE,MIN_AGE,type AgeGroup} from '../../lib/age-policy';
import {emailPattern} from '../../lib/email-check';

export type AgeValue = {birthDate: string; guardianName: string; guardianEmail: string};
export const emptyAge: AgeValue = {birthDate: '', guardianName: '', guardianEmail: ''};

export function groupOf(value: AgeValue): AgeGroup | null {
  const age = ageFrom(value.birthDate);
  return age === null ? null : ageGroup(age);
}

/** Mesma validação do servidor, para avisar antes de enviar. */
export function ageError(value: AgeValue, ownEmail: string): string | null {
  const group = groupOf(value);
  if (!group) return 'Informe sua data de nascimento.';
  if (group === 'blocked') return blockedMessage;
  if (group !== 'teen_linked') return null;
  const name = value.guardianName.trim(), email = value.guardianEmail.trim().toLowerCase();
  if (name.length < 3 || !name.includes(' ')) return 'Informe o nome completo do seu responsável.';
  if (!emailPattern.test(email)) return 'O e-mail do responsável não parece válido.';
  if (email === ownEmail.trim().toLowerCase()) return 'O e-mail do responsável precisa ser diferente do seu.';
  return null;
}

export const agePayload = (value: AgeValue) => groupOf(value) === 'teen_linked'
  ? {birthDate: value.birthDate, guardianName: value.guardianName.trim(), guardianEmail: value.guardianEmail.trim().toLowerCase()}
  : {birthDate: value.birthDate};

const today = () => new Date().toISOString().slice(0, 10);

/** Data de nascimento e, de 13 a 15 anos, os dados do responsável legal (ECA Digital, art. 24). */
export default function AgeFields({id, value, onChange, disabled}: {id: string; value: AgeValue; onChange: (value: AgeValue) => void; disabled?: boolean}) {
  const group = groupOf(value);
  const set = (patch: Partial<AgeValue>) => onChange({...value, ...patch});
  return <>
    <label htmlFor={id + '-birth'}>Data de nascimento</label>
    <input id={id + '-birth'} className="age-date" type="date" value={value.birthDate} min="1900-01-01" max={today()} onChange={e => set({birthDate: e.target.value})} autoComplete="bday" aria-describedby={id + '-birth-help'} disabled={disabled} required/>
    <small id={id + '-birth-help'}>Pedimos por lei. Ela não aparece no seu perfil.</small>
    {group === 'blocked' && <p className="age-note is-blocked" role="alert">{blockedMessage}</p>}
    {group === 'teen_linked' && <div className="age-guardian" role="group" aria-labelledby={id + '-guardian-title'}>
      <p id={id + '-guardian-title'} className="age-note"><strong>Menos de {LINK_AGE} anos?</strong> Sua conta precisa ficar vinculada a um responsável legal. Vamos mandar um e-mail para ele autorizar e você só entra depois disso.</p>
      <label htmlFor={id + '-gname'}>Nome completo do responsável</label>
      <input id={id + '-gname'} value={value.guardianName} onChange={e => set({guardianName: e.target.value})} maxLength={80} autoComplete="off" placeholder="Mãe, pai ou responsável legal" disabled={disabled} required/>
      <label htmlFor={id + '-gmail'}>E-mail do responsável</label>
      <input id={id + '-gmail'} type="email" value={value.guardianEmail} onChange={e => set({guardianEmail: e.target.value})} autoComplete="off" placeholder="responsavel@email.com" disabled={disabled} required/>
    </div>}
    {group === 'teen' && <small className="age-hint">Entre 16 e 17 anos, use o Apollux com o conhecimento do seu responsável.</small>}
    {group === null && value.birthDate === '' && <small className="age-hint">É preciso ter {MIN_AGE} anos ou mais. De {MIN_AGE} a {LINK_AGE - 1}, com um responsável vinculado.</small>}
  </>;
}
