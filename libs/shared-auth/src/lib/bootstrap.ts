export { AceitesPendentes } from './services/aceites-pendentes.service';
export type { EstadoDosAceites } from './services/aceites-pendentes.service';
export type { AceitePendente, VersaoDoTermoPendente } from './models/aceite-pendente.model';
export { AuthService } from './services/auth.service';
export { AvisoDeVencimentoDaSessao } from './services/aviso-de-vencimento-da-sessao.service';
export type { SituacaoDoAviso } from './services/aviso-de-vencimento-da-sessao.service';
export { SessaoEncerrada } from './services/sessao-encerrada.service';
export { rotaPedida } from './services/rota-pedida';
export { UserContextService, idDaContaAutenticada } from './services/user-context.service';
export { MotivoDoAcessoNegadoService } from './services/motivo-do-acesso-negado.service';
export { provideAuth } from './providers/auth.provider';
export {
  IR_A_PAGINA_INICIAL_PUBLICA,
  ROTA_DA_PAGINA_INICIAL_PUBLICA,
  AUTH_ALLOWED_URLS,
  AUTH_CONFIG,
  AUTORIZACAO_BASE_PATH,
  PROFILE_BASE_PATH,
  PROVEDOR_DE_LOGIN,
} from './tokens/auth.tokens';
export type { ProvedorDeLogin } from './tokens/auth.tokens';
export { LoginErrorCode, classifyLoginError } from './models/login-error.model';
export type { AuthConfig } from './models/auth-config.model';
export type { LoginErrorDetails } from './models/login-error.model';
export type { UniPlusTokenClaims } from './models/token-claims.model';
export type { UserProfile } from './models/user.model';
export type { PerfilConcedido, RespostaDoPerfil } from './models/perfil-concedido.model';
export { escopoDoPerfil, prazoDoPerfil, rotuloDoPerfil } from './models/perfil-concedido.model';
export { PermissoesService } from './services/permissoes.service';
export type { EstadoDasPermissoes, PermissaoEfetiva } from './services/permissoes.service';
export { PerfisDeAcessoService } from './services/perfis-de-acesso.service';
export type { EstadoDosPerfis } from './services/perfis-de-acesso.service';
export { RenovacaoDoAcesso, RenovacaoSemResposta } from './services/renovacao-do-acesso.service';
export { PERMISSAO } from './permissoes/catalogo';
export type { CodigoDePermissao, ModuloDePermissao } from './permissoes/catalogo';
