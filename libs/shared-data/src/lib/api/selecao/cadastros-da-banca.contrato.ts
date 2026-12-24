// Tipos escritos à mão enquanto a API não publica as rotas no contrato OpenAPI; quando o cliente
// gerado as trouxer, estes tipos passam a vir de `./schema`.

import type { ModoDeDeliberacaoCodigo } from './schema';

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
  /** Ausente enquanto a API não o informa. */
  readonly modoDeDeliberacao?: `${ModoDeDeliberacaoCodigo}`;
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
  readonly numeroInscricao: string;
  /** O nome de exibição da pessoa candidata (o social, quando ela o escolheu); ausente sem ele. */
  readonly nome?: string | null;
  readonly modalidade: ModalidadeDoCadastroDto;
  readonly chamada: ChamadaDoCadastroDto;
  readonly situacao: SituacaoDoCadastro;
  readonly atribuidaAMim: boolean;
  /** Ausente enquanto o cadastro está disponível. */
  readonly atribuidaA?: PessoaComOCadastroDto | null;
}

export interface RegrasDaChamadaDto extends ChamadaDoCadastroDto {
  /** Primeiro dia em que a banca pode analisar, em `AAAA-MM-DD`; nulo na pré-análise. */
  readonly analiseComecaEm?: string | null;
  /** Junta a forma da banca e o dia em que a análise começa; o limite não entra. */
  readonly permiteAssumir: boolean;
  /** Cadastros em análise por pessoa; nulo quando não há limite. */
  readonly limite: number | null;
}

export interface ResumoDosCadastrosDaBancaDto {
  readonly minhasEmAnalise: number;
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
  /** Nulo traz todos os cadastros da banca. */
  readonly atribuidaAMim: true | null;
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
