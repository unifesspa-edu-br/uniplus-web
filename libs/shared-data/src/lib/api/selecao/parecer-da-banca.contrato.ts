import type { components } from './schema';

type Schemas = components['schemas'];

export {
  ResultadoDoItemDoParecerCodigo as ResultadoDoDocumentoCodigo,
  ResultadoDoParecerCodigo as ResultadoDaAnaliseCodigo,
} from './schema';

export type ResultadoDoDocumento = Schemas['ResultadoDoItemDoParecerCodigo'];
export type ItemDoParecerDto = Schemas['DecisaoDoDocumentoRequest'];
export type MarcacaoDoParecerDto = Schemas['MarcacaoDoParecerDto'];
/** A marcação enviada leva só a chave do item e a resposta; o texto conferido é a API que guarda. */
export type MarcacaoDaConferenciaRequest = Schemas['MarcacaoDaConferenciaRequest'];
export type PedidoDeParecerDto = Schemas['RegistrarParecerDaBancaRequest'];
export type ParecerRegistradoDto = Schemas['ParecerRegistradoDto'];
export type ImpedimentoDto = Schemas['ImpedimentoDoParecerDto'];
export type ItemDoParecerRegistradoDto = Schemas['ItemDoParecerVigenteDto'];
export type ParecerVigenteDto = Schemas['ParecerVigenteDto'];
export type PedidoDeDevolucaoDto = Schemas['DevolverCadastroRequest'];
export type DevolucaoRegistradaDto = Schemas['CadastroDevolvidoDto'];
