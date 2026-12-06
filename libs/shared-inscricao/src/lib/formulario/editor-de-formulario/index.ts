export { idsDescritivos } from './ids';
export { pontosConhecidosDaInscricao } from './modelo/pontos-conhecidos-da-inscricao';
export { EditorDeFormularioComponent } from './editor-de-formulario';
export {
  ehColetavel,
  dadosDeMembroParaAcrescentar,
  dadosParaAcrescentar,
  pressupostosParaAcrescentar,
  tipoDeCampoDe,
} from './modelo/catalogo-de-campos';
export {
  comDadosConhecidosAntes,
  dadosCitadosPeloConteudo,
  dadosCitaveisPelaSecao,
  dadosCitaveisPeloItem,
  dadosCitaveisPelosTermos,
  dadosOferecidos,
  type ValoresDaTela,
  dadosQueExigemResposta,
  predicadosSobreRespostasAnteriores,
  todosOsCampos,
} from './modelo/citacoes';
export {
  BLOCOS,
  BLOCO_COMPROVACAO_DOCUMENTAL,
  BLOCO_MODALIDADES_CALCULADAS,
  BLOCO_REVISAO_E_ACEITE,
  DADO_DOCUMENTO_IDENTIFICACAO,
  FINALIDADES,
  FINALIDADE_INSCRICAO,
  LIMITES_DO_FORMULARIO,
  OBRIGATORIEDADES,
  OBRIGATORIEDADE_INICIAL,
  OBRIGATORIEDADE_NUNCA,
  OBRIGATORIEDADE_QUANDO,
  OBRIGATORIEDADE_SEMPRE,
  REGRAS_INICIAIS,
  SECAO_DADOS_BASICOS,
  TIPO_BLOCO,
  TIPO_SECAO,
  apresentacaoDaPagina,
  apresentacaoDoCampo,
  blocosAdmitidos,
  conteudoInicial,
} from './modelo/constantes';
export { conteudoParaEnvio, numeroDigitadoInvalido, semDadosBasicos } from './modelo/envio';
export {
  DADO_PARENTESCO,
  MAXIMO_DE_CAMPOS_DO_GRUPO,
  PROPRIO_CANDIDATO,
  acrescentarCampoAoGrupo,
  camposDoGrupo,
  comCampoDoGrupo,
  comGrupo,
  dadosCitaveisPeloCampoDoGrupo,
  dadosCitaveisPeloGrupo,
  motivoDaRemocaoTravadaDoGrupo,
  moverCampoNoGrupo,
  quantidadeNoTeto,
  removerCampoDoGrupo,
  removerGrupo,
} from './modelo/grupos';
export { alternativaSemOProprioCampo, comImpedimento, impedimentoCabe } from './modelo/impedimento';
export {
  acrescentarItem,
  comItem,
  moverEntrada,
  moverItem,
  podeMoverEntrada,
  podeMoverItem,
  removerItem,
  ufsAnteriores,
} from './modelo/itens';
export { entradasDaSecao, paginasEmOrdem, renumerar } from './modelo/ordem-das-entradas';
export {
  CODIGOS_EM_TEXTO,
  conteudoComCodigos,
  type TrocaDeCodigos,
} from './modelo/codigos-do-conteudo';
export { acrescentarPressuposto, removerPressuposto } from './modelo/pressupostos';
export {
  problemaDaRestricao,
  problemaDoGrupoDeOpcoes,
  problemaDoLimiteDeData,
  problemaDosAnos,
  problemaDosDias,
} from './modelo/problemas-da-restricao';
export {
  type RecusaDaRestricao,
  type RecusasDoConteudo,
  distribuirRecusas,
  recusasDaRestricao,
  recusasDoGrupoDeOpcoes,
} from './modelo/recusas';
export {
  LIMITE_EM_DATA_FIXA,
  LIMITE_CONTADO_DO_ENVIO,
  RESTRICAO_FAIXA_DE_DATA,
  RESTRICAO_FAIXA_NUMERICA,
  RESTRICAO_MUNICIPIOS_DA_UF,
  RESTRICAO_OPCOES_DAS_RESPOSTAS,
  RESTRICAO_OPCOES_PERMITIDAS,
  RESTRICAO_TAMANHO_TEXTO,
  type CondicoesDoAcrescimo,
  entradaDeOpcoesNova,
  fontesDasOpcoes,
  limiteDeDataNovo,
  opcoesDaFonteCabemNoAlvo,
  restricaoNova,
  restricoesParaAcrescentar,
} from './modelo/restricoes-de-valor';
export {
  acrescentarBloco,
  acrescentarSecao,
  comPagina,
  paginaFixa,
  moverPagina,
  podeMoverPagina,
  removerPagina,
} from './modelo/secoes';
export {
  acrescentarTermo,
  comTermo,
  moverTermo,
  removerTermo,
  termosEmOrdem,
  termosParaAcrescentar,
} from './modelo/termos';
export {
  type ApresentacaoDaPagina,
  type ApresentacaoDoCampo,
  type ChaveDaEntrada,
  type ConteudoDoFormulario,
  ESCOPO_CANDIDATO,
  ESCOPO_MEMBRO,
  type EntradaDaSecao,
  type EscopoDoCampo,
  type PaginaDoFormulario,
  type ExibicaoEObrigatoriedade,
  type DadoDoFormulario,
  type GrupoDoFormulario,
  type Impedimento,
  type ItemDoFormulario,
  type LimiteDeDataNoWire,
  type NumeroDigitado,
  type Obrigatoriedade,
  type OcorrenciasDoGrupo,
  type OpcaoDoFormulario,
  type OpcoesCondicionadas,
  type PredicadoNoWire,
  type RegrasDoCampo,
  type RestricaoDeValor,
  type ResultadoDaEdicao,
  type ResultadoDoGrupo,
  type TermoDisponivel,
  type TipoDeCampoDoVocabulario,
  type TermoDoFormulario,
  type VersaoDoTermo,
} from './modelo/tipos';
export {
  SEM_TIPOS_DE_RESTRICAO,
  rotuloDoTipoDeRestricao,
  tiposOferecidosAoCampo,
  type TipoDeRestricaoOferecido,
  type TiposDeRestricaoDoEditor,
} from './modelo/tipos-de-restricao';
export * from './termos-disponiveis';

export type {
  CaminhoDoCampo,
  CamposEditadosDoFormulario,
  EdicaoDoFormulario,
} from './modelo/campos-editados';
