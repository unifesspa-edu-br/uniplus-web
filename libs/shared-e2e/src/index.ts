export {
  escapeRegExp,
  resetPasswords,
  keycloakLogin,
  keycloakLogout,
  expectUserInHeader,
} from './lib/keycloak-login';
export { criarClienteDeSessaoCurta } from './lib/cliente-de-sessao-curta';
export type { ClienteDeSessaoCurta, PrazosDaSessaoCurta } from './lib/cliente-de-sessao-curta';
export { acompanharTokens, esperarAteOInstante } from './lib/tokens-da-sessao';
export type { AcompanhamentoDosTokens, SessaoDoToken } from './lib/tokens-da-sessao';
export { createGlobalSetup, setupKeycloakAuth } from './lib/keycloak-auth-fixture';
export type { KeycloakAuthSetupOptions } from './lib/keycloak-auth-fixture';
export {
  runAxeWcagAA,
  runAxeWcagAAAApplicable,
  WCAG_A_AA_TAGS,
  WCAG_AAA_APPLICABLE_TAGS,
} from './lib/a11y';
export type { RunAxeOptions } from './lib/a11y';
export { assertOrdemDeFocoSegueOLeiaute, tabAte } from './lib/a11y-ordem-de-foco';
export { assertAaaVisualContract } from './lib/a11y-contrato-visual';
export type { AaaVisualContractOptions } from './lib/a11y-contrato-visual';
export {
  assertDocumentoSemRolagemVertical,
  assertReflowContract,
  horizontalOverflow,
} from './lib/a11y-reflow';
export { assertPerfilDaBarraCompleto } from './lib/a11y-perfil-da-barra';
export { conferirAtalhoDeConteudo } from './lib/atalho-de-conteudo';
export { conferirFocoAoFecharOMenu } from './lib/foco-do-menu';
export { assertTextSpacingResilience } from './lib/a11y-espacamento-de-texto';
export { falharPermissoesEfetivas, mockPermissoesEfetivas } from './lib/permissoes-efetivas';
export {
  acharNaListagem,
  API_URL,
  GESTOR_DE_ACESSOS,
  REPRESENTANTE_DO_CONTROLADOR,
  SEGUNDO_GESTOR_DE_ACESSOS,
  SUBSTITUTO_DO_REPRESENTANTE,
  chamarApi,
  descricaoDoErroDaApi,
  entrarComoPersona,
  identidadeDoToken,
  tokenDaPersona,
  chaveDaBase,
} from './lib/backend-real';
export {
  AUTOR_DAS_VERSOES,
  aguardarDocumentoVerificado,
  aprovarVersaoPendente,
  codigosEmVigor,
  decidirVersao,
  diferencaDeComposicao,
  enviarDocumentoDaVersao,
  garantirPerfil,
  lerPerfil,
  proporVersao,
} from './lib/versoes-de-perfil-reais';
export { garantirConcessao } from './lib/concessoes-reais';
export { garantirAssinante, garantirGestaoDeAssinantes } from './lib/assinantes-reais';
export type { AssinanteDeTeste } from './lib/assinantes-reais';
export { comTrava } from './lib/trava-entre-processos';
export { PDF_MINIMO, enviarPelaUrlAssinada, ErroEnvioArquivo } from './lib/envio-de-arquivo';
export { SENHA_DAS_PERSONAS } from './lib/credenciais';
export type { RespostaDaApi } from './lib/backend-real';
export type { JsonDaApi } from './lib/json-da-api';
export {
  ACESSOS_DA_SIMULACAO,
  aprovarCatalogoInicial,
  garantirCadastrosDoRoteiro,
  garantirOperadorDoRoteiro,
  OPERADOR_DO_ROTEIRO,
  prepararAcessosDaSimulacao,
  unidadeDoCertame,
} from './lib/simulacao-real';
export { lerTopicoDoKafka } from './lib/kafka-real';
export type { MensagemDecodificada } from './lib/decodificar-avro';
export { LARGURAS_DA_JANELA_DE_ACEITE } from './lib/larguras-da-janela-de-aceite';
export { elementosCobertos, elementosNaAlturaDosBotoes } from './lib/elementos-cobertos';
export { focoForaDaPaginaPorTras } from './lib/foco-em-dialogo';
export { conferirFraseVisivelNaTela } from './lib/frase-visivel-na-tela';
export { esperarOperacaoEmCurso } from './lib/operacao-em-curso-do-dialogo';

export {
  caminhoDoRoteiro,
  rodarRoteiroDeProcesso,
  rodarRoteiroComAjustes,
  criarProcessoComDocumentosNaInscricao,
} from './lib/roteiro-da-api';
export type {
  AjustesDoRoteiro,
  DocumentoExigidoAjustado,
  FormularioAcrescentado,
  OpcoesDoProcessoComDocumentos,
} from './lib/roteiro-da-api';

export { mascararDocumentos } from './lib/mascarar-resultados';

export { exigirEtag } from './lib/envio-de-arquivo';

export {
  aguardarFimDaInscricao,
  fimDaInscricao,
  lerCertame,
  periodoDaClassificacao,
  faseAbertaComFolga,
} from './lib/fim-da-inscricao';

export {
  ESPERA_DA_VERIFICACAO_MS,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
  INTERVALO_DA_SONDAGEM_MS,
} from './lib/prazos-da-api-real';

export {
  abrirVlibras,
  acionarPeloInteragir,
  acompanharArquivosDoVlibras,
  botaoInteragirDoVlibras,
  conferirTraducaoDoTexto,
  fecharVlibras,
  prepararVlibras,
} from './lib/vlibras';
export { registrarAnuncios } from './lib/anuncios-do-estado-vazio';
export {
  aceitarConviteDeAssinante,
  referenciaDoConviteDaPersona,
} from './lib/convite-de-assinante';
export type { BuscaDoConvite } from './lib/convite-de-assinante';
export { prepararSeletorDeArquivo } from './lib/seletor-de-arquivo';
export { conferirBotaoInteiro } from './lib/botao-inteiro';
export { criarProcessoComManifestacao } from './lib/processo-com-manifestacao';
export * from './lib/preenchimento-da-inscricao';
export { buscarCepNaApi } from './lib/busca-de-cep';
export { esperarListaCarregada } from './lib/lista-carregada';
export { cortarDownloadDaTela } from './lib/download-de-tela';
export type { DownloadCortado } from './lib/download-de-tela';
export * from './lib/nome-social-da-conta';
export {
  PROCESSO_ID as PROCESSO_DA_INSCRICAO,
  API_URL as URL_DA_API_DA_INSCRICAO,
  somenteDigitos,
  PERSONA,
  HELENA,
  CAMILA,
  CECILIA,
  BARBARA,
  BRUNA,
  PAULA,
  LARA,
  NOME_SOCIAL_DA_HELENA,
  EDICAO_DO_ENEM,
  MUNICIPIO_DO_FATOR,
  MUNICIPIO_DE_RESIDENCIA_DO_FATOR,
  ORGAO_EMISSOR,
} from './lib/persona-da-inscricao';
export type { Persona } from './lib/persona-da-inscricao';
export {
  botaoDeEnvio,
  irAoUltimoPasso,
  enviarPeloTeclado,
  esperarComprovanteDoEnvio,
} from './lib/envio-da-inscricao';
export type { EnvioDaInscricao } from './lib/envio-da-inscricao';

export {
  TITULO_DO_AVISO_DE_ABERTURA,
  TEXTO_DO_AVISO_DE_ABERTURA,
  ROTULO_DO_BOTAO_RECARREGAR,
  SELETOR_DO_AVISO,
  RUNTIME_CONFIG_QUEBRADA,
  RUNTIME_CONFIG_COM_PLACEHOLDER,
  RUNTIME_CONFIG_SEM_API_URL,
  simularAberturaValida,
  falharRuntimeConfig,
  responderRuntimeConfig,
  segurarArquivo,
  reterRecursoDaAbertura,
  cortarCodigoInicial,
  cortarTudoMenosDocumento,
  contarPedidosDeDocumento,
  contarPedidosDaApi,
  registrarFalhasNaAbertura,
  botaoRecarregar,
  esperarAvisoDeAbertura,
  esperarAvisoAusente,
  esperarAplicativoAberto,
  conferirAvisoAcessivel,
} from './lib/falha-na-abertura';
export type {
  CorteDeDownloads,
  PedidoRetido,
  PedidosDeDocumento,
  RecursoDaAbertura,
} from './lib/falha-na-abertura';
