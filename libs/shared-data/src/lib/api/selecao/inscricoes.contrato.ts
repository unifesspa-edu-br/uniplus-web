import type { components } from './schema';

type Schemas = components['schemas'];

/**
 * As respostas pelo código do dado, com o valor em JSON. O schema gerado tipa esses dicionários como
 * `Record<string, never>`; o resto de cada tipo vem dele. O município vem como o código IBGE, em texto,
 * no rascunho, e como `{ codigo, rotulo }` (`MunicipioGravado`, de `@uniplus/shared-utils`) na inscrição enviada e no comprovante.
 */
export type RespostasDaInscricao = Readonly<Record<string, unknown>>;

export type OcorrenciaDeGrupoInscricaoInput = Omit<
  Schemas['OcorrenciaDeGrupoInscricaoInput'],
  'respostas'
> & { readonly respostas: RespostasDaInscricao | null };

export type GruposDaInscricao = Readonly<
  Record<string, readonly OcorrenciaDeGrupoInscricaoInput[]>
>;

export type AceiteDeTermoInput = Schemas['AceiteDeTermoInput'];

type FormularioDaInscricaoDto = Omit<
  Schemas['FormularioDaInscricaoDto'],
  'respostas' | 'derivados' | 'grupos'
> & {
  readonly respostas: RespostasDaInscricao;
  readonly derivados: RespostasDaInscricao;
  readonly grupos: GruposDaInscricao;
};

export type InscricaoDto = Omit<Schemas['InscricaoDto'], 'formulario' | 'escolhasDeCurso'> & {
  readonly formulario: FormularioDaInscricaoDto;
  readonly escolhasDeCurso: Schemas['EscolhasDeCursoDaInscricaoDto'] & {
    /** Oferta indicada para a lista de espera, quando houver. */
    readonly ofertaCursoListaDeEsperaId?: string | null;
    /** A versão do edital pede a indicação para a lista de espera. */
    readonly indicaCursoDaListaDeEspera?: boolean;
  };
};

export type InscricaoRequest = Omit<Schemas['InscricaoRequest'], 'respostas' | 'grupos'> & {
  readonly respostas: RespostasDaInscricao | null;
  readonly grupos: GruposDaInscricao | null;
  /** Oferta indicada para a lista de espera; nulo significa não participar. */
  readonly ofertaCursoListaDeEsperaId?: string | null;
};

/**
 * O comprovante de um envio, pronto para exibir: rótulos, seções, nomes de termos e de cursos são os
 * da versão em que a inscrição foi enviada. A resposta de cada item vem em JSON; o `tipo` diz como lê-la.
 */
export type ComprovanteDaInscricaoDto = Omit<
  Schemas['ComprovanteDaInscricaoDto'],
  'escolhasDeCurso'
> & {
  readonly escolhasDeCurso: Schemas['EscolhasDeCursoNoComprovanteDto'] & {
    /** O edital pede a indicação de curso para a lista de espera. */
    readonly indicaCursoDaListaDeEspera?: boolean;
    /** Ordem da opção indicada, ou nulo quando não participa. */
    readonly ordemDaOpcaoNaListaDeEspera?: 1 | 2 | null;
  };
};

export type DocumentoDoComprovanteDto = Schemas['DocumentoDoComprovanteDto'];

export type ArquivoDoComprovanteDto = Schemas['ArquivoDoComprovanteDto'];

export type SecaoDoComprovanteDto = Schemas['SecaoDoComprovanteDto'];

export type GrupoDoComprovanteDto = Schemas['GrupoDoComprovanteDto'];

export type ItemDoComprovanteDto = Schemas['ItemDoComprovanteDto'];

/** O que a submissão devolve: onde está o comprovante emitido, sem o documento. */
export type ReciboDaInscricaoDto = Schemas['ReciboDaInscricaoDto'];

export type MinhaInscricaoDto = Schemas['MinhaInscricaoDto'];

export type AcoesDaInscricaoDto = Schemas['AcoesDaInscricaoDto'];

export type AcoesDoArquivoDto = Schemas['AcoesDoArquivoDto'];

export type AcoesDoDocumentoDto = Schemas['AcoesDoDocumentoDto'];

export type CancelamentoDaInscricaoRequest = Schemas['CancelamentoDaInscricaoRequest'];

/**
 * O que as respostas determinam no processo, calculado pela API sem gravar (ADR-0143): as modalidades
 * em que o candidato concorre ou o que falta responder para saber.
 */
export type AvaliacaoDaInscricaoDto = Schemas['AvaliacaoDaInscricaoDto'];

/** Os documentos que o edital exige diante das respostas, por fase. */
export type DocumentosDaInscricaoDto = Schemas['DocumentosDaInscricaoDto'];

export type ModalidadesDaInscricaoDto = Schemas['ModalidadesDaInscricaoDto'];

/** As respostas da consulta, mescladas pela API ao rascunho gravado: o que não vier vale o gravado. */
export type AvaliacaoDaInscricaoRequest = Omit<
  Schemas['AvaliacaoDaInscricaoRequest'],
  'respostas' | 'grupos'
> & {
  readonly respostas: RespostasDaInscricao | null;
  readonly grupos: GruposDaInscricao | null;
};

/** O pedido de envio de um arquivo que atende uma exigência de documento da inscrição. */
export type IniciarEnvioDeDocumentoDaInscricaoRequest =
  Schemas['IniciarEnvioDeDocumentoDaInscricaoRequest'];

/** O arquivo pendente e a URL pré-assinada de PUT, de validade curta. */
export type IniciarEnvioDeDocumentoDaInscricaoDto =
  Schemas['IniciarEnvioDeDocumentoDaInscricaoDto'];

/** O ETag do PUT, que fixa a versão do objeto que o verificador confere. */
export type ConfirmarEnvioDeDocumentoDaInscricaoRequest =
  Schemas['ConfirmarEnvioDeDocumentoDaInscricaoRequest'];

/**
 * A URL de curta validade do arquivo verificado do candidato. É uma credencial: usa-se na hora e não
 * se guarda.
 */
export type AcessoArquivoDoCandidatoDto = Schemas['AcessoArquivoDoCandidatoDto'];

/** O valor de um campo revelado a pedido de quem opera o processo. */
export type CampoReveladoDto = Schemas['CampoReveladoDto'];

/** O arquivo confirmado, com a situação da verificação e a mensagem ao candidato. */
export type ArquivoDaApresentacaoDto = Schemas['ArquivoDaApresentacaoDto'];

/** Onde o arquivo está na verificação feita depois da confirmação. */
export { SituacaoDoArquivoDoCandidatoCodigo } from './schema';
export { ExibicaoDoValorDoItemCodigo, FormaDoValorDoItemCodigo } from './schema';

/**
 * Uma inscrição na listagem de quem opera o processo. A API omite o campo que a permissão da pessoa
 * não alcança, sem indicar a omissão: cada campo é opcional.
 */
export type InscricaoDoProcessoDto = Schemas['InscricaoDoProcessoDto'];

/** O nome do candidato na listagem: item classificado, que leva só o `valor`; a classificação não sai no JSON. */
export type NomeClassificadoDto = Schemas['NomeClassificadoDto'];

/** O CPF no padrão `***.999.999-**`; `podeRevelar` é sempre falso na listagem, porque a revelação é no detalhe. */
export type CpfMascaradoDto = Schemas['CpfMascaradoDto'];

/**
 * A inscrição na consulta de quem opera o processo. A API projeta cada item pela permissão da sua
 * classe e omite o que a pessoa não pode ver, sem indicação: os campos fixos são opcionais e as
 * listas só trazem o que foi permitido.
 */
export type InscricaoAdministrativaDto = Schemas['InscricaoAdministrativaDto'];

/** Uma seção do formulário com as respostas fora de grupo e os grupos repetíveis. */
export type SecaoDaInscricaoDto = Schemas['SecaoDaInscricaoDto'];

export type GrupoDaInscricaoDto = Schemas['GrupoDaInscricaoDto'];

export type OcorrenciaDaInscricaoDto = Schemas['OcorrenciaDaInscricaoDto'];

/**
 * Uma resposta do formulário. O `tipo` diz como ler o `valor` e o `componente`, como exibi-lo; o
 * `valor` do identificador já vem mascarado. Quem só pode revelar o identificador recebe o item sem
 * `valor` e com `podeRevelar` verdadeiro.
 */
export type ItemDeRespostaDto = Schemas['ItemDeRespostaDto'];

/** Os metadados de um arquivo enviado; o nome original e a chave do objeto nunca saem. */
export type ArquivoAdministrativoDto = Schemas['ArquivoAdministrativoDto'];
