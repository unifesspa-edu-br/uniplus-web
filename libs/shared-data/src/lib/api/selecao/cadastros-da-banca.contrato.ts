// Tipos escritos à mão enquanto a API não publica as rotas no contrato OpenAPI; quando o cliente
// gerado as trouxer, estes tipos passam a vir de `./schema`.

import type { PapelDaBancaCodigo } from './schema';

export interface LocalDaBancaDeAvaliacao {
  readonly processoId: string;
  readonly faseId: string;
  readonly etapaId: string;
  readonly bancaId: string;
}

export interface BancaDeAvaliacaoDto {
  readonly faseId: string;
  readonly etapaId: string;
  readonly bancaId: string;
  readonly nome: string;
  readonly podeConduzir: boolean;
  /** O que a banca faz; ausente enquanto a API não o informa. */
  readonly papel?: `${PapelDaBancaCodigo}`;
}

export const SituacaoDoCadastroCodigo = {
  DISPONIVEL: 'DISPONIVEL',
  EM_ANALISE: 'EM_ANALISE',
  CONCLUIDA: 'CONCLUIDA',
} as const;
export type SituacaoDoCadastro =
  (typeof SituacaoDoCadastroCodigo)[keyof typeof SituacaoDoCadastroCodigo];

export interface ModalidadeDoCadastroDto {
  readonly codigo: string;
  readonly nome: string;
}

export interface ChamadaDoCadastroDto {
  readonly id: string;
  /** Ausente enquanto a API não lê a convocação. */
  readonly numero?: number;
}

export interface PessoaComOCadastroDto {
  readonly designacaoId: string;
  readonly nome: string | null;
}

export interface CadastroDaBancaDto {
  readonly avaliacaoId: string;
  readonly modalidade: ModalidadeDoCadastroDto;
  readonly chamada: ChamadaDoCadastroDto;
  readonly situacao: SituacaoDoCadastro;
  readonly atribuidaAMim: boolean;
  /** Só vem para quem conduz a banca. */
  readonly atribuidaA?: PessoaComOCadastroDto | null;
  /** Só na pré-análise: a pessoa candidata enviou algo novo depois da conclusão. */
  readonly temReenvioParaRever?: boolean;
}

export interface RegrasDaChamadaDto extends ChamadaDoCadastroDto {
  /** Instante ISO 8601 em que o prazo de envio termina. */
  /** Ausente na pré-análise, que acontece durante o prazo de envio. */
  readonly analiseAPartirDe?: string | null;
  /** Junta a forma da banca e o fim do prazo de envio; o limite não entra. */
  readonly permiteAssumir: boolean;
  /** Cadastros em análise por pessoa; nulo quando não há limite. */
  readonly limite: number | null;
}

export interface ResumoDosCadastrosDaBancaDto {
  readonly minhasEmAnalise: number;
  /** Só na pré-análise. */
  readonly minhasComReenvioParaRever?: number;
  readonly podeConduzir: boolean;
  readonly modalidades: readonly ModalidadeDoCadastroDto[];
  readonly chamadas: readonly RegrasDaChamadaDto[];
}

export interface CadastroAssumidoDto {
  readonly avaliacaoId: string;
  readonly atribuicaoId: string;
  readonly atribuidaEm: string;
}

export interface FiltroDosCadastros {
  readonly situacao: SituacaoDoCadastro | null;
  readonly modalidade: string | null;
  readonly chamadaId: string | null;
}

export interface PedidoDeAtribuicaoDeCadastrosDto {
  /** De 1 a 100, sem repetir; a posição de cada um é a que as recusas apontam. */
  readonly avaliacaoIds: readonly string[];
  readonly designacaoId: string;
  /** De 1 a 500 caracteres. */
  readonly justificativa: string;
}

export interface CadastrosAtribuidosDto {
  readonly atribuidaEm: string;
  readonly atribuicoes: readonly {
    readonly avaliacaoId: string;
    readonly atribuicaoId: string;
  }[];
}

export interface DesignacaoEmExercicioNaBancaDto extends PessoaComOCadastroDto {
  readonly emAnalise: number;
}
