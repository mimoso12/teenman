/** Evento global que pede ao AuthCard para abrir o modal de cadastro. */
export const SIGNUP_EVENT = 'apollux:open-signup';
export const openSignup = () => window.dispatchEvent(new Event(SIGNUP_EVENT));
