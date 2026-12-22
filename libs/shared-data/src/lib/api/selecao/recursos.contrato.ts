import type {
  AceiteDeTermoInput,
  GruposDaInscricao,
  RespostasDaInscricao,
  SecaoDoComprovanteDto,
} from './inscricoes.contrato';
import type { FormularioApresentadoDoProcessoDto } from './processos-seletivos.contrato';
import type { components } from './schema';

type Schemas = components['schemas'];

/*
 * O schema gerado ainda não traz o recurso da pessoa candidata: os tipos próprios dele são escritos
 * aqui conforme o contrato da API, e o que o schema já descreve vem dele.
 */

/** O período em que o recurso é aceito. */
export interface PrazoDeRecursoAbertoDto {
  /** Primeiro instante em que o recurso é aceito: o da publicação do resultado. */
  readonly inicioDaAdmissao: string;
  /** Instante em que a contagem do prazo começa. */
  readonly inicioDaContagem: string;
  /** Primeiro instante em que o recurso não é mais aceito. */
  readonly encerraEm: string;
}

/** O resultado publicado contra o qual cabe o recurso. */
export interface ResultadoRecorrivelDto {
  readonly tipoCodigo: string;
  readonly tipoNome: string;
  readonly ciclo: number | null;
  readonly publicadoEm: string;
}

/**
 * Uma decisão contra a qual a pessoa recorre. Quem recorre devolve à API, sem alterar, a que a lista
 * de recursos apresentou.
 */
export interface DecisaoContestadaDto {
  /** A fase em que a decisão foi tomada; nula quando a decisão é de uma etapa. */
  readonly tipoFaseOrigemId: string | null;
  /** A etapa em que a decisão foi tomada; nula quando a decisão é da fase. */
  readonly etapaProcessoId: string | null;
  readonly tipoDeDecisao: string;
  /** A parte da decisão que se contesta; nula quando é a decisão inteira. */
  readonly alvo: Schemas['AlvoDoProcedimentoDeRecursoDto'] | null;
  /** A chamada em que a decisão foi publicada; nula quando o resultado não é de chamada. */
  readonly chamadaId: string | null;
}

/** Uma decisão que a pessoa pode contestar. */
export interface DecisaoContestavelDto {
  readonly decisao: DecisaoContestadaDto;
  /** O nome do tipo da decisão, para exibir. */
  readonly descricao: string;
  /** O nome da fase ou da etapa em que a decisão foi tomada. */
  readonly lugar: string;
  /** O recurso já apresentado contesta esta decisão. */
  readonly contestada: boolean;
}

export interface SituacaoDoRecursoApresentadoDto {
  readonly versaoAtual: number;
  readonly apresentadoEm: string;
  readonly ultimaVersaoEm: string;
}

/** O motivo que impede a pessoa de recorrer agora. */
export interface ImpedimentoDoRecursoDto {
  readonly codigo: string;
  readonly mensagem: string;
}

/** Um prazo de recurso que diz respeito à pessoa, com o que ela pode fazer nele agora. */
export interface RecursoDaInscricaoDto {
  readonly prazoDeRecursoId: string;
  readonly resultado: ResultadoRecorrivelDto;
  readonly prazo: PrazoDeRecursoAbertoDto;
  readonly decisoesContestaveis: readonly DecisaoContestavelDto[];
  /** O recurso já apresentado; nulo quando não há. */
  readonly recurso: SituacaoDoRecursoApresentadoDto | null;
  readonly podeApresentar: boolean;
  readonly podeAlterar: boolean;
  /** Por que a pessoa não pode apresentar nem alterar; nulo quando pode. */
  readonly impedimento: ImpedimentoDoRecursoDto | null;
}

/** O formulário do recurso, na versão do edital que rege o prazo. Vale o prazo do recurso. */
export interface FormularioDoRecursoDto {
  readonly prazo: PrazoDeRecursoAbertoDto;
  readonly formulario: FormularioApresentadoDoProcessoDto;
}

/**
 * A última versão do recurso, com as listas na forma do pedido. A marca da versão, que a alteração
 * devolve no `If-Match`, vem no cabeçalho `ETag`, e não no corpo.
 */
export interface RecursoDto {
  readonly prazoDeRecursoId: string;
  readonly versao: number;
  readonly apresentadaEm: string;
  readonly podeAlterar: boolean;
  readonly decisoes: readonly DecisaoContestadaDto[];
  readonly respostas: RespostasDaInscricao;
  readonly grupos: GruposDaInscricao;
  readonly aceites: readonly AceiteDeTermoInput[];
}

/** Uma versão enviada do recurso. Vale a última. */
export interface VersaoDoRecursoDto {
  readonly versao: number;
  readonly apresentadaEm: string;
  readonly vale: boolean;
}

/**
 * O recurso completo, na apresentação e na alteração: a resposta e o aceite que não voltam na
 * alteração saem da nova versão. As decisões já contestadas têm de voltar todas.
 */
export interface RecursoRequest {
  readonly decisoes: readonly DecisaoContestadaDto[] | null;
  readonly respostas: RespostasDaInscricao | null;
  readonly grupos: GruposDaInscricao | null;
  readonly aceites: readonly AceiteDeTermoInput[] | null;
}

/** O recibo da versão do recurso que o sistema recebeu. */
export interface ReciboDoRecursoDto {
  readonly prazoDeRecursoId: string;
  readonly numeroInscricao: string;
  readonly versao: number;
  readonly apresentadaEm: string;
  /** O código que confirma o conteúdo desta versão. */
  readonly codigoDeVerificacao: string;
}

/** O comprovante de uma versão do recurso, com o texto da versão do edital que rege o prazo. */
export interface ComprovanteDoRecursoDto {
  readonly numeroInscricao: string;
  /** O nome da pessoa, o social quando ela o prefere. */
  readonly nome: string;
  readonly processo: string;
  /** O nome do resultado contestado. */
  readonly resultado: string;
  readonly versao: number;
  /** Esta é a versão que vale: a última enviada. */
  readonly vale: boolean;
  readonly apresentadaEm: string;
  readonly codigoDeVerificacao: string;
  /** Os nomes das decisões contestadas. */
  readonly decisoes: readonly string[];
  /** As seções do formulário do recurso; a pergunta facultativa sem resposta vem sem `valor`. */
  readonly secoes: readonly SecaoDoComprovanteDto[];
  readonly termos: readonly Schemas['TermoAceitoDoComprovanteDto'][];
}
