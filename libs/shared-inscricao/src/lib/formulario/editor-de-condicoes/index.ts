export { CondicaoDeDadoComponent } from './condicao-de-dado';
export { EditorDeCondicoesComponent } from './editor-de-condicoes';
export * from './condicoes/valores-de-modalidade';
export * from './condicoes/citacao-de-dado-calculado';
export * from './motivo-da-protecao-pendente';
export {
  type ClausulaDeCondicoes,
  type CondicaoEmClausula,
  type CondicaoPosicionada,
  clausulasDe,
  comClausulaEm,
  comCondicaoEm,
  comCondicaoTrocadaEm,
  condicaoNova,
  numerosDeClausula,
  renumerarClausulas,
  semClausulaEm,
  semCondicaoEm,
} from './condicoes/condicoes-em-clausulas';
export {
  type ClausulasNoWire,
  type CondicaoNoWire,
  type OperadorNaResposta,
  clausulasDaResposta,
  codigoDoOperador,
  deClausulasDoWire,
  paraClausulasDoWire,
  predicadoComOperadores,
} from './condicoes/condicoes-no-wire';
export {
  alcanceDaCondicao,
  problemaDaCondicao,
  problemasDeCondicoes,
} from './condicoes/conferencia-da-condicao';
export {
  FONTE_MUNICIPIOS,
  type DadoDoCatalogo,
  type DadoEscolhivel,
  type TipoDeDominio,
  type ValorDoCatalogo,
  dadoEscolhivel,
  dadosEscolhiveis,
  dadosEscolhiveisComCitacoes,
  nomesDoCatalogo,
  operadorPadrao,
  rotuloDoOperador,
  rotuloDoValor,
} from './condicoes/dados-escolhiveis';
export {
  type CondicaoDeDado,
  type OpcaoDeValor,
  RESPOSTAS_BOOLEANAS,
  VALOR_FALSO,
  VALOR_VERDADEIRO,
  comOperador,
  comValorEscalar,
  comValoresDeLista,
  valorEscalarDe,
  valoresDeListaDe,
} from './condicoes/valor-da-condicao';
export * from './leitura-de-condicoes';

export * from './condicoes/oferta-com-citacoes';
