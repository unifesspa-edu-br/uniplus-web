import type { components } from './schema';

type Schemas = components['schemas'];

// O cadastro aberto traz o parecer vigente: quem usa um usa o outro.
export * from './parecer-da-banca.contrato';
export {
  FormaDeEntregaDoArquivoCodigo,
  RespostaDaConferenciaCodigo,
  SituacaoDaEntregaCodigo,
} from './schema';

export type ArquivoDoDocumentoDto = Schemas['ArquivoDoItemDto'];
export type ItemDoCadastroDto = Schemas['ItemDoCadastroDto'];
export type DadoDeclaradoDto = Schemas['DadoAnalisadoDto'];
export type DocumentoDispensadoDto = Schemas['DocumentoDispensadoDto'];
export type RespostaQueDispensouDto = Schemas['RespostaQueDispensouDto'];
export type SecaoDeDadosDeclaradosDto = Schemas['SecaoDeclaradaDto'];
/** Valores que o sistema calcula, como idade e maioridade; ninguém os declarou. */
export type DadosCalculadosDaPessoaDto = Schemas['DadosCalculadosDaPessoaDto'];
export type RespostaDaConferencia = Schemas['RespostaDaConferenciaCodigo'];
export type MotivoOferecidoABancaDto = Schemas['MotivoParaDecidirDto'];
export type ItemDeConferenciaDto = Schemas['ItemAConferirDto'];
export type CadastroAbertoDto = Schemas['CadastroAbertoDto'];
/** O que a pessoa quer fazer com o arquivo: vê-lo no navegador ou guardá-lo. */
export type FormaDeEntregaDoArquivo = Schemas['FormaDeEntregaDoArquivoCodigo'];
