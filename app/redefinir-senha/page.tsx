import type {Metadata} from 'next';
import Mark from '../../components/mark';
import ResetPasswordForm from '../../components/landing/reset-password-form';
import '../landing.css';

export const metadata: Metadata = {
  title: 'Redefinir senha | Apollux',
  robots: {index: false},
};

export default function RedefinirSenha() {
  return <div className="ax-landing">
    <header className="ax-top">
      <a className="ax-brand" href="/" aria-label="Apollux início"><Mark/><span>apollux</span></a>
    </header>
    <main className="reset-stage">
      <ResetPasswordForm/>
    </main>
  </div>;
}
