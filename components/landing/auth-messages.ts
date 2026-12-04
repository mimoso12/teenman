export function authMessage(code?: string) {
  switch (code) {
    case 'invalid_credentials': return 'E-mail ou senha incorretos. Confira e tente novamente.';
    case 'email_not_confirmed': return 'Confirme seu e-mail antes de entrar. Confira também a caixa de spam.';
    case 'user_already_exists': return 'Já existe uma conta com esse e-mail. Entre com sua senha.';
    case 'weak_password': return 'Escolha uma senha mais forte, com pelo menos 8 caracteres.';
    case 'over_email_send_rate_limit': case 'over_request_rate_limit': return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'signup_disabled': return 'O cadastro está temporariamente indisponível.';
    default: return 'Não foi possível concluir. Confira os dados e tente novamente.';
  }
}
