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
    default: return 'Não foi possível concluir. Confira os dados e tente novamente.';
  }
}

/** Erro do signUp com detalhe real quando o código não é conhecido. */
export function signupError(error: {code?: string; status?: number; message?: string; name?: string}) {
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'Sem conexão com o servidor de contas. Confira sua internet e tente novamente.';
  const known = authMessage(error.code);
  if (known !== authMessage()) return known;
  if (error.status && error.status >= 500) return `O servidor de contas falhou (${error.status}). Tente de novo em instantes.`;
  return error.message ? `Não foi possível criar a conta: ${error.message}` : known;
}
