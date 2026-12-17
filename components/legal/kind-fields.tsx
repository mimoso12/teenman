'use client';
import {accountKinds,type AccountKind} from '../../lib/account-kind';
import {ageFrom,LINK_AGE} from '../../lib/age-policy';

export type KindValue = {kind: AccountKind; companyName: string; cnpj: string; childName: string; childBirthDate: string; alvara: string; operatorDeclaration: boolean};
export const emptyKind: KindValue = {kind: 'personal', companyName: '', cnpj: '', childName: '', childBirthDate: '', alvara: '', operatorDeclaration: false};
export const kindPayload = (value: KindValue) => value.kind === 'personal' ? {kind: 'personal'}
  : value.kind === 'business' ? {kind: value.kind, companyName: value.companyName, cnpj: value.cnpj, operatorDeclaration: value.operatorDeclaration}
  : {kind: value.kind, childName: value.childName, childBirthDate: value.childBirthDate, alvara: value.alvara, operatorDeclaration: value.operatorDeclaration};

function formatCnpj(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}

/** Tipo de conta: pessoal, empresa (CNPJ) ou artista mirim (no nome do responsável legal). */
export default function KindFields({id, value, onChange, disabled}: {id: string; value: KindValue; onChange: (value: KindValue) => void; disabled?: boolean}) {
  const set = (patch: Partial<KindValue>) => onChange({...value, ...patch});
  const childAge = ageFrom(value.childBirthDate);
  return <>
    <span className="kind-label" id={id + '-kind'}>Tipo de conta</span>
    <div className="kind-switch" role="radiogroup" aria-labelledby={id + '-kind'}>
      {accountKinds.map(item => <button key={item.id} type="button" role="radio" aria-checked={value.kind === item.id} className="kind-option" onClick={() => set({kind: item.id})} disabled={disabled}>
        <strong>{item.label}</strong><span>{item.hint}</span>
      </button>)}
    </div>
    {value.kind !== 'personal' && <div className="age-guardian">
      <p className="age-note">{value.kind === 'business'
        ? <>Conta de <strong>empresa</strong>: criada e operada por um adulto que representa a empresa. A conta fica em análise até conferirmos o CNPJ e o documento de quem a opera.</>
        : <>Conta de <strong>artista mirim</strong>: fica no nome do responsável legal, que opera 100% da conta. O artista não recebe a senha e não entra no palco ao vivo. Abaixo de 13 anos, a conta nunca é monetizada. A conta fica em análise até conferirmos os documentos e o alvará judicial (ECA, art. 149).</>}</p>
      {value.kind === 'business' ? <>
        <label htmlFor={id + '-company'}>Razão social ou nome da empresa</label>
        <input id={id + '-company'} value={value.companyName} onChange={e => set({companyName: e.target.value})} maxLength={120} autoComplete="organization" disabled={disabled} required/>
        <label htmlFor={id + '-cnpj'}>CNPJ</label>
        <input id={id + '-cnpj'} value={value.cnpj} onChange={e => set({cnpj: formatCnpj(e.target.value)})} inputMode="numeric" placeholder="00.000.000/0000-00" disabled={disabled} required/>
      </> : <>
        <label htmlFor={id + '-child'}>Nome artístico do artista mirim</label>
        <input id={id + '-child'} value={value.childName} onChange={e => set({childName: e.target.value})} maxLength={80} autoComplete="off" disabled={disabled} required/>
        <label htmlFor={id + '-childbirth'}>Data de nascimento do artista mirim</label>
        <input id={id + '-childbirth'} className="age-date" type="date" value={value.childBirthDate} min="1990-01-01" max={new Date().toISOString().slice(0, 10)} onChange={e => set({childBirthDate: e.target.value})} disabled={disabled} required/>
        <label htmlFor={id + '-alvara'}>Nº do alvará judicial {childAge !== null && childAge >= LINK_AGE ? '(opcional a partir de 16 anos)' : ''}</label>
        <input id={id + '-alvara'} value={value.alvara} onChange={e => set({alvara: e.target.value})} maxLength={60} autoComplete="off" placeholder="Autorização da Vara da Infância" disabled={disabled}/>
      </>}
      <label className="kind-declare"><input type="checkbox" checked={value.operatorDeclaration} onChange={e => set({operatorDeclaration: e.target.checked})} disabled={disabled}/>
        <span>{value.kind === 'business' ? 'Declaro que represento a empresa, tenho 18 anos ou mais e serei a única pessoa a operar a conta.' : 'Declaro que sou o responsável legal do artista mirim, tenho 18 anos ou mais e vou operar a conta 100%, sem dar a senha a ele.'}</span></label>
    </div>}
  </>;
}
