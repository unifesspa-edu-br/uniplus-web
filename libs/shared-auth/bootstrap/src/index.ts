export { AceitesPendentes } from '../../src/lib/services/aceites-pendentes.service';
export { AuthService } from '../../src/lib/services/auth.service';
export { SessaoEncerrada } from '../../src/lib/services/sessao-encerrada.service';
export { rotaPedida } from '../../src/lib/services/rota-pedida';
export { pessoaDaSessao } from '../../src/lib/services/pessoa-da-sessao';
export { AvisoDeVencimentoDaSessao } from '../../src/lib/services/aviso-de-vencimento-da-sessao.service';
export type { SituacaoDoAviso } from '../../src/lib/services/aviso-de-vencimento-da-sessao.service';
export {
  UserContextService,
  idDaContaAutenticada,
} from '../../src/lib/services/user-context.service';
export { MotivoDoAcessoNegadoService } from '../../src/lib/services/motivo-do-acesso-negado.service';
export { provideAuth } from '../../src/lib/providers/auth.provider';
export {
  IR_A_PAGINA_INICIAL_PUBLICA,
  ROTA_DA_PAGINA_INICIAL_PUBLICA,
  AUTH_ALLOWED_URLS,
  AUTH_CONFIG,
  AUTORIZACAO_BASE_PATH,
  PROFILE_BASE_PATH,
  PROVEDOR_DE_LOGIN,
} from '../../src/lib/tokens/auth.tokens';
export type { ProvedorDeLogin } from '../../src/lib/tokens/auth.tokens';
export { LoginErrorCode, classifyLoginError } from '../../src/lib/models/login-error.model';
export type { AuthConfig } from '../../src/lib/models/auth-config.model';
export type { LoginErrorDetails } from '../../src/lib/models/login-error.model';
export type { UniPlusTokenClaims } from '../../src/lib/models/token-claims.model';
export type { UserProfile } from '../../src/lib/models/user.model';
export type {
  PerfilConcedido,
  RespostaDoPerfil,
} from '../../src/lib/models/perfil-concedido.model';
export {
  escopoDoPerfil,
  prazoDoPerfil,
  rotuloDoPerfil,
} from '../../src/lib/models/perfil-concedido.model';
export { PermissoesService } from '../../src/lib/services/permissoes.service';
export type {
  EstadoDasPermissoes,
  PermissaoEfetiva,
} from '../../src/lib/services/permissoes.service';
export { PerfisDeAcessoService } from '../../src/lib/services/perfis-de-acesso.service';
export type { EstadoDosPerfis } from '../../src/lib/services/perfis-de-acesso.service';
export {
  RenovacaoDoAcesso,
  RenovacaoSemResposta,
} from '../../src/lib/services/renovacao-do-acesso.service';
export { PERMISSAO } from '../../src/lib/permissoes/catalogo';
export type { CodigoDePermissao, ModuloDePermissao } from '../../src/lib/permissoes/catalogo';
export type { AceitePendente, AceiteRegistrado } from '../../src/lib/models/aceite-pendente.model';
