import type { components } from './schema';

type Schemas = components['schemas'];

export * from './parecer-da-banca.contrato';
export {
  FormaDeEntregaDoArquivoCodigo,
  RespostaDaConferenciaCodigo,
  SituacaoDaEntregaCodigo,
  SituacaoDoPedidoDeReenvioCodigo,
} from './schema';

export type ArquivoDoDocumentoDto = Schemas['ArquivoDoItemDto'];
export type DocumentoDispensadoDto = Schemas['DocumentoDispensadoDto'];
export type RespostaQueDispensouDto = Schemas['RespostaQueDispensouDto'];
export type PedidoDeReenvioFeitoDto = Schemas['PedidoDeReenvioDoItemDto'];
export type MotivoDaPreAnaliseDto = Schemas['MotivoDaPreAnaliseDto'];
export type ImpedimentoDaPreAnaliseDto = Schemas['ImpedimentoDaPreAnaliseDto'];
export type FormularioDaPreAnaliseDto = Schemas['FormularioDaPreAnaliseDto'];
export type PreAnaliseDoCadastroDto = Schemas['PreAnaliseDoCadastroDto'];
export type ItemDoCadastroDto = Schemas['ItemDoCadastroDto'];
export type DadoDeclaradoDto = Schemas['DadoAnalisadoDto'];
export type SecaoDeDadosDeclaradosDto = Schemas['SecaoDeclaradaDto'];
export type DadosCalculadosDaPessoaDto = Schemas['DadosCalculadosDaPessoaDto'];
export type RespostaDaConferencia = Schemas['RespostaDaConferenciaCodigo'];
export type MotivoOferecidoABancaDto = Schemas['MotivoParaDecidirDto'];
export type ItemDeConferenciaDto = Schemas['ItemAConferirDto'];
export type RascunhoDaConferenciaDto = Schemas['RascunhoDaConferenciaDto'];
export type CadastroAbertoDto = Schemas['CadastroAbertoDto'];
export type FormaDeEntregaDoArquivo = Schemas['FormaDeEntregaDoArquivoCodigo'];
