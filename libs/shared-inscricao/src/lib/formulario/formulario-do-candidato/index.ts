export { FormularioDoCandidatoComponent, type PendenciaDaSecao } from './formulario-do-candidato';
export { EnvioDoDocumentoComponent } from './envio-do-documento';
export type {
  CampoApresentado,
  DependenciasDaAvaliacao,
  ErroDoServidor,
  FormularioDoCandidato,
  FormularioNoProcesso,
  GrupoApresentado,
  PressupostoDoFormulario,
  PassoPrefixado,
  RespostaFixa,
  PaginaApresentada,
  ValorDeEnumDaResposta,
  TermoApresentado,
  ValorSelecionavel,
} from './formulario-do-candidato.model';
export { formularioDaResposta, type FormularioNaResposta } from './formulario-da-resposta';
export { localizarCampo } from './formulario-do-candidato.model';
export { compararPosicoes, posicaoNaTela } from './ordem-na-tela';
export {
  CONCORRE,
  FALTA_RESPONDER,
  NAO_CONCORRE,
  rotuladasPelaOrdem,
  type ModalidadeRotulada,
  type AvaliacaoNaTela,
  type ModalidadesAvaliadas,
} from './modalidades-avaliadas';
export {
  AGUARDE_A_VERIFICACAO,
  documentosDoFormulario,
  type DocumentoAvaliado,
  type DocumentosAvaliados,
} from './documentos-avaliados';
export { derivadosDoSistema, type DerivadoDoSistema } from './derivados-do-sistema';
export {
  casoDaSimulacao,
  lerArquivoDoFormulario,
  type ArquivoDoFormulario,
} from './arquivo-do-formulario';
export {
  SimulacaoDeFormularioComponent,
  type ConferenciaComOServidor,
  type SimulacaoParaConferir,
} from './simulacao-de-formulario';
export { PressupostosDaSimulacaoComponent } from './pressupostos-da-simulacao';
export {
  separarMunicipiosGravados,
  type MunicipiosGravados,
  type MunicipiosSeparados,
} from './valor-de-municipio-gravado';
export { baixarJson } from './baixar-json';
export { divergenciasEntre, type Divergencia } from './divergencias';
export {
  interpretarFormulario,
  type InterpretacaoDoFormulario,
} from './interpretador/interpretador';
export type { RegrasInvalidas } from './interpretador/definicao-do-formulario';
export { PermissaoDeEdicao } from './permissao-de-edicao';
export type { RespostasGravadas } from './confirmacao-do-campo';
export type {
  AvaliacaoDoFormulario,
  CampoAvaliado,
  EnvioDasRespostas,
  RegrasDoFormulario,
  SimulacaoDoFormulario,
  ValorJson,
} from './interpretador/regras-do-formulario';
export {
  campoDaExigencia,
  apontaODocumento,
  ehCampoDeDocumento,
  detalheDoArquivoEnviado,
  regrasDoArquivo,
  rotuloDoFormato,
  tipoDeMidiaDoArquivo,
  type AlteracaoDoArquivo,
  type AlteracoesDosArquivos,
  type AlvoDoEnvio,
  type DadosDoArquivoEnviado,
  type ArquivoEnviado,
  type DesfechoDaRemocao,
  type DesfechoDoDownload,
  type DesfechoDoEnvio,
  type EnvioDeDocumentos,
  type OQueSeEnvia,
  type SituacaoDaExigencia,
  type SituacaoDoArquivo,
} from './envio-de-documentos';
export { comparaComLista, ehNegacao } from './interpretador/predicado';

export {
  localizarRecusaDaOcorrencia,
  classificarRecusaDoGrupo,
} from './caminho-da-recusa-do-grupo';
export { titulosNaOrdemDaLista } from './documentos-por-pessoa';
export { type PedidoDeCorrecao } from './pedido-de-correcao';
