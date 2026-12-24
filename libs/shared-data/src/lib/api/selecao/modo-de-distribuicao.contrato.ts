/**
 * O modo de distribuição das pessoas entre as bancas de uma análise: o que a API responde e o que
 * ela recebe. A unidade o define na operação das bancas, fora do edital.
 */

export const ModoDeDistribuicaoCodigo = {
  AUTOMATICA: 'AUTOMATICA',
  MANUAL: 'MANUAL',
} as const;

export type ModoDeDistribuicaoCodigo =
  (typeof ModoDeDistribuicaoCodigo)[keyof typeof ModoDeDistribuicaoCodigo];

export interface ModoComRotulo {
  readonly codigo: ModoDeDistribuicaoCodigo;
  readonly rotulo: string;
}

/** O modo em vigor de uma análise. Sem definição, `aviso` diz o que vale enquanto isso. */
export interface ModoEmVigor {
  readonly forma: ModoComRotulo;
  readonly definida: boolean;
  readonly aviso: string | null;
}

export interface BancaDaAnaliseDto {
  readonly bancaId: string;
  readonly numero: number;
}

export interface AnaliseComBancasDto {
  /** A banca que identifica a análise: é ela que vai na rota do modo. */
  readonly bancaDeclaradaId: string;
  readonly etapaId: string | null;
  readonly rotulo: string;
  readonly tipo: { readonly codigo: string; readonly rotulo: string };
  readonly modalidades: readonly string[];
  readonly bancas: readonly BancaDaAnaliseDto[];
  readonly formaDeEncaminhamento: ModoEmVigor & { readonly etag: string };
}

export interface AnalisesComBancasDto {
  readonly podeAlterar: boolean;
  readonly analises: readonly AnaliseComBancasDto[];
}

export interface MudancaDoModoDto {
  readonly numero: number;
  readonly formaAnterior: ModoComRotulo | null;
  readonly forma: ModoComRotulo;
  readonly definidaEm: string;
  readonly definidaPorNome: string | null;
}

/** O modo de uma análise com o histórico, da mudança mais recente à mais antiga. */
export interface ModoDeDistribuicaoDaAnaliseDto extends ModoEmVigor {
  readonly mudancas: readonly MudancaDoModoDto[];
}

export interface PedidoDoModoDeDistribuicao {
  readonly formaDeEncaminhamento: ModoDeDistribuicaoCodigo;
}

/** A fase do processo publicado cujas análises se consultam. */
export interface LocalDaFase {
  readonly processoId: string;
  readonly faseId: string;
}
