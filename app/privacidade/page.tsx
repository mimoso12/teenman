import {redirect} from 'next/navigation';

export const metadata = {title: 'Privacidade | Apollux'};

/** A Política de Privacidade vive junto dos Termos, na Parte 2. */
export default function Page() {
  redirect('/termos#privacidade');
}
