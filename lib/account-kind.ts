/**
 * Tipos de conta do Apollux.
 * - personal: conta da própria pessoa (regras de idade de lib/age-policy).
 * - business: conta empresarial (agência, produtora, empresa), operada por maior de 18 anos com CNPJ.
 * - managed_minor: artista mirim, conta no nome do responsável legal, que a opera 100%
 *   (LGPD art. 14, § 1º; ECA art. 149, II: alvará judicial para participação artística).
 * Artistas com menos de 13 anos só podem estar no Apollux por business ou managed_minor.
 */
import {ADULT_AGE, ageFrom, LINK_AGE} from './age-policy';

export type AccountKind = 'personal' | 'business' | 'managed_minor';
export const accountKinds: {id: AccountKind; label: string; hint: string}[] = [
  {id: 'personal', label: 'Pessoal', hint: 'Sua própria conta.'},
  {id: 'business', label: 'Empresa', hint: 'Agência, produtora ou marca, com CNPJ.'},
  {id: 'managed_minor', label: 'Artista mirim', hint: 'Conta no nome do responsável legal.'},
];

export function validCnpj(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (length: number) => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return calc(12) === Number(digits[12]) && calc(13) === Number(digits[13]);
}

export type KindInput = {kind?: unknown; companyName?: unknown; cnpj?: unknown; childName?: unknown; childBirthDate?: unknown; alvara?: unknown; operatorDeclaration?: unknown};
export type KindData =
  | {kind: 'personal'}
  | {kind: 'business'; company: {name: string; cnpj: string}}
  | {kind: 'managed_minor'; child: {name: string; birth_date: string; alvara: string | null}};

const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';

/** Mesma regra no cliente e no servidor. Devolve os dados limpos ou a mensagem de erro. */
export function checkKind(input: KindInput, holderBirthDate: string): KindData | string {
  const kind = input.kind === 'business' || input.kind === 'managed_minor' ? input.kind : 'personal';
  if (kind === 'personal') return {kind};
  const holderAge = ageFrom(holderBirthDate);
  if (holderAge === null || holderAge < ADULT_AGE) return `Contas de empresa e de artista mirim só podem ser criadas e operadas por maiores de ${ADULT_AGE} anos. Use a sua data de nascimento, não a do artista.`;
  if (input.operatorDeclaration !== true) return 'Confirme que a conta será operada só por você, sem acesso do artista mirim à senha.';
  if (kind === 'business') {
    const name = text(input.companyName, 120), cnpj = text(input.cnpj, 20).replace(/\D/g, '');
    if (name.length < 2) return 'Informe a razão social ou o nome da empresa.';
    if (!validCnpj(cnpj)) return 'Esse CNPJ não é válido.';
    return {kind, company: {name, cnpj}};
  }
  const name = text(input.childName, 80), birth = typeof input.childBirthDate === 'string' ? input.childBirthDate : '', alvara = text(input.alvara, 60);
  const childAge = ageFrom(birth);
  if (name.length < 2) return 'Informe o nome artístico do artista mirim.';
  if (childAge === null || childAge >= ADULT_AGE) return 'Informe a data de nascimento do artista mirim (menor de 18 anos).';
  if (childAge < LINK_AGE && alvara.length < 5) return 'Informe o número do alvará judicial que autoriza a atividade artística (ECA, art. 149).';
  return {kind, child: {name, birth_date: birth, alvara: alvara || null}};
}

/** app_metadata do tipo de conta: empresa e artista mirim ficam em análise até a revisão dos documentos. */
export function kindMetadata(data: KindData) {
  if (data.kind === 'personal') return {account_kind: 'personal'};
  return {account_kind: data.kind, account_review: 'pending', ...(data.kind === 'business' ? {company: data.company} : {child_artist: data.child})};
}
