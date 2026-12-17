export interface UserProfile {
  id: string;
  username: string;
  email: string;
  nomeCivil: string;
  nomeSocial?: string;
  cpf: string;
  /**
   * Quem emitiu o acesso (o `iss` do token). A API identifica uma conta pelo par emissor e
   * identificador da conta; quem indica outra pessoa por esse par usa o emissor do próprio acesso.
   */
  emissor?: string;
}
