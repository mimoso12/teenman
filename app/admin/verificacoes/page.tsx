import {redirect} from 'next/navigation';

/** A fila antiga agora vive no painel /admin. */
export default function Page() {
  redirect('/admin?tab=verificacoes');
}
