export { apiFailure, apiOk, isApiFailure, isApiOk } from './api-result';
export type { ApiFailure, ApiOk, ApiResult } from './api-result';

export { apiResultInterceptor } from './api-result.interceptor';

export { parseLink } from './link-header';
export type { ParsedLink } from './link-header';

export {
  API_MAX_PAGE_SIZE,
  CURSOR_EXPIRADO_CODE,
  CURSOR_INVALIDO_CODE,
  createCursor,
  cursorToString,
  ehCursorDePaginacaoExpirado,
  ehCursorDePaginacaoObsoleto,
  extractNextCursor,
  extractPrevCursor,
} from './pagination';
export { coletarPaginas } from './coletar-paginas';
export { LIMITE_INICIAL, ListaPorCursor, type SituacaoDaLista } from './lista-por-cursor';
export {
  LIMITE_PADRAO_DA_LISTAGEM,
  comBusca,
  comOrdenacaoDaPrimeiraPagina,
  comTotalNaPrimeiraPagina,
  janelaDaPagina,
  paramsDosFiltros,
} from './parametros-de-listagem';
export type { JanelaDaPagina } from './parametros-de-listagem';
export { lookupCompleto } from './lookup-completo';
export type { LookupCompleto } from './lookup-completo';
export { useCursorObsoletoRecovery } from './use-cursor-obsoleto-recovery';
export type {
  CursorPagina,
  UseCursorObsoletoRecoveryOptions,
} from './use-cursor-obsoleto-recovery';

export { descreverVinculo, resolverVinculo } from './resolucao-de-vinculo';
export type { EstadoDoVinculo, ResolucaoDeVinculo } from './resolucao-de-vinculo';
export type { Cursor, PaginationDirection } from './pagination';

export {
  CLIENT_PROBLEM_CODES,
  CODIGO_ACEITE_DO_TERMO_PENDENTE,
  ehCodigoDeFaltaDeResposta,
} from './problem-details';
export type {
  ClientProblemCode,
  IdentificadorDoItem,
  LegalReference,
  ProblemDetails,
  ProblemValidationError,
} from './problem-details';

export { identificadorDoPedido, referenciaDaRecusa } from './referencia-ao-suporte';
export type { ReferenciaAoSuporte } from './referencia-ao-suporte';

export { separarCausas } from './causas-do-problema';
export { distribuirCausas } from './causas-distribuidas';
export type { CausasDistribuidas } from './causas-distribuidas';
export { textoDaRecusaOuTitulo, textoDasCausas, textoDasCausasOuTitulo } from './texto-das-causas';
export type { CausaDeCampo, CausaGeral, CausasDoProblema } from './causas-do-problema';

export { enderecoHttps } from './endereco-https';
export { paginaDoErro, paginaDoProblema } from './pagina-do-erro';
export { identificadoresDoErro, recusasDoProblema } from './recusas-do-problema';
export type { RecusaDoProblema, RecusasDoProblema } from './recusas-do-problema';

export { SignedUploadClient } from './signed-upload';

export { STATUS_HTTP, ehRecusaDefinitiva } from './status-http';
export type { StatusHttp } from './status-http';

export {
  ehFalhaDoCliente,
  ehFalhaDoServidor,
  motivoDaRecusa,
  ProblemI18nService,
} from './problem-i18n.service';
export type { ProblemMessage } from './problem-i18n.service';

export { useApiConsulta, useApiResource } from './use-api-resource';
export type { UseApiConsultaRef, UseApiResourceRef } from './use-api-resource';
export { textoDaFalhaDaLeitura } from './texto-da-falha-da-leitura';

export { buildVendorMimeAccept, VENDOR_MIME_TOKEN, withVendorMime } from './vendor-mime';
export type { VendorMimeDeclaration } from './vendor-mime';

export {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  comRecusaDePermissaoTratadaNaChamada,
} from './recusa-de-permissao';

export { salvarArquivo } from './salvar-arquivo';
export { ChaveDeSubstituicao, proximaChave } from './chave-de-substituicao';
export { comChave } from './comando-com-chave';
export type { RespostaDoComando } from './comando-com-chave';
export {
  ENDERECO_DE_ENVIO_VENCIDO,
  abrirAcessoComRecusa,
  abrirAcessoEmNovaAba,
  baixarPeloAcesso,
  destinoExpirado,
  enviarAoStorage,
  exigirEtagDoEnvio,
  falhaDoArmazenamento,
} from './envio-pre-assinado';
export type {
  DesfechoDaAbertura,
  DesfechoDoDownload,
  DestinoPreAssinado,
  EnvioComEtag,
  EnvioFalhou,
  FaseDoEnvio,
  ProgressoDoEnvio,
  ResultadoEnvio,
} from './envio-pre-assinado';

export { tituloDaFalha } from './titulo-da-falha';

export {
  AcompanhamentoDaVerificacao,
  acompanharVerificacao,
  esperaDaConsulta,
  faseDaSituacaoDoArquivo,
} from './verificacao-do-arquivo';

export * from './releitura-enquanto-processa';

export { textoDoServidorPodeSerExibido, tituloDaFalhaParaExibir } from './erro-do-uniplus';
export {
  AVISO_DO_ENVIO_PENDENTE,
  MENSAGEM_SEM_RESPOSTA,
  TITULO_ENVIO_SEM_CONFIRMACAO,
  TITULO_SEM_RESPOSTA,
  ehTextoDeFaltaDeResposta,
  fraseDaFalhaDoEnvio,
  tituloDoAvisoDoEnvio,
} from './mensagem-sem-resposta';
export { problemaDeRede, problemaInesperado } from './leitura-do-problema';

export { EnvioDoComando, type RecusaDoComando } from './envio-do-comando';
export { EnviosSemDesfecho, identificacaoDoEnvio } from './envios-sem-desfecho';
export {
  CODIGO_PEDIDO_NAO_ENVIADO,
  MENSAGEM_PEDIDO_NAO_ENVIADO,
  STATUS_PEDIDO_NAO_ENVIADO,
  ehPedidoNaoEnviado,
  pedidoNaoEnviado,
} from './pedido-nao-enviado';
export { ehMetodoDeEnvio } from './prazo-sem-resposta';
export { PedidoIncerto } from './pedido-incerto';
export {
  EnvioComDesfecho,
  type DesfechoDoComando,
  type OperacaoEnviada,
} from './envio-com-desfecho';
