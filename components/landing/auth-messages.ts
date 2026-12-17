export function authMessage(code?: string) {
  switch (code) {
    case 'invalid_credentials': return 'E-mail ou senha incorretos. Confira e tente novamente.';
    case 'email_not_confirmed': return 'Confirme seu e-mail antes de entrar. Confira também a caixa de spam.';
    case 'user_already_exists': case 'email_exists': return 'Já existe uma conta com esse e-mail. Entre com sua senha.';
    case 'weak_password': return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
    case 'same_password': return 'A nova senha precisa ser diferente da atual.';
    case 'session_not_found': case 'session_expired': return 'Seu link de redefinição expirou. Peça um novo em "Esqueci minha senha".';
    case 'over_email_send_rate_limit': case 'over_request_rate_limit': return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'email_address_invalid': return 'Esse e-mail não foi aceito. Confira se está escrito certo ou use outro endereço.';
    case 'email_address_not_authorized': return 'O envio de e-mail de confirmação está restrito no Supabase para esse endereço. Configure um SMTP próprio ou use um e-mail autorizado.';
    case 'validation_failed': return 'Confira os dados: e-mail e senha precisam estar preenchidos corretamente.';
    case 'signup_disabled': return 'O cadastro está temporariamente indisponível.';
    case 'user_banned': return 'Esta conta foi banida por violar os Termos (por exemplo, idade falsa). Para contestar, escreva para contato@apollux.com.br.';
    // Provedor "Email" desligado no painel do Supabase: nenhum login por senha funciona.
    case 'email_provider_disabled': return 'O login por e-mail está desativado no servidor. Ative o provedor Email em Authentication → Sign In / Providers no painel do Supabase.';
    default: return 'Não foi possível concluir. Confira os dados e tente novamente.';
  }
}

type AuthErrorLike = {code?: string; status?: number; message?: string; name?: string};

/** Detalhe técnico curto para o usuário repassar ao suporte: status, código e mensagem crua do Supabase. */
function detail(error: AuthErrorLike) {
  return [error.status ? `HTTP ${error.status}` : '', error.code || '', error.message || ''].filter(Boolean).join(' · ');
}

/** Erro do signUp com a mensagem real do Supabase quando o código não é conhecido. */
export function signupError(error: AuthErrorLike) {
  const raw = detail(error);
  if (/sending confirmation email/i.test(error.message || '')) {
    return `O Supabase não conseguiu enviar o e-mail de confirmação, então a conta não foi criada. Confira o SMTP em Authentication → Emails no painel do Supabase. (${raw})`;
  }
  // AuthRetryableFetchError com status 0 é falha de rede de verdade; 502/503/504 são o gateway do Supabase.
  if (error.name === 'AuthRetryableFetchError' && !error.status) return `Sem conexão com o servidor de contas. Confira sua internet e tente novamente. (${raw || 'falha de rede'})`;
  const known = authMessage(error.code);
  if (known !== authMessage()) return known;
  if (error.status && error.status >= 500) return `O servidor de contas falhou. Tente de novo em instantes. (${raw})`;
  return raw ? `Não foi possível criar a conta: ${raw}` : known;
}
