/**
 * O modo de distribuição das pessoas entre as bancas de uma análise: o que a API responde e o que
 * ela recebe. A unidade o define na operação das bancas, fora do edital.
 */
import type { components } from './schema';

export {
  FormaDeEncaminhamentoCodigo as ModoDeDistribuicaoCodigo,
  OrigemDaListaDeConferenciaCodigo,
  SituacaoDoFuncionamentoDaBancaCodigo,
} from './schema';

export type ModoComRotulo = components['schemas']['FormaDeEncaminhamento'];
/** Os códigos da situação de uma banca no cadastro. */
export { SituacaoDoFuncionamentoDaBancaCodigo as SituacaoDaBancaCodigo } from './schema';

/** Uma faixa de trabalho como a API a devolve: sem número na fase que não tem chamadas. */
export type PeriodoDeTrabalhoDto = components['schemas']['PeriodoDeTrabalhoDaBancaDto'];

/** Uma banca de uma análise, a do edital ou uma cadastrada pela unidade. */
export type BancaDaAnaliseDto = components['schemas']['BancaDaAnaliseDto'];

export type ParametrosDoRecursoDto = components['schemas']['ParametrosRegraPrazoRecursoDto'];

/** Um recurso da etapa: `atoCodigo` diz de qual publicação o prazo corre. */
export type RecursoDaEtapaNaAnaliseDto = components['schemas']['RegraDeRecursoDaEtapaDto'];

/**
 * `podeAlterar` é de cada análise: a mesma pessoa altera uma e só consulta outra. A análise que não
 * distribui pessoas entre bancas, como a de recurso, vem sem `formaDeEncaminhamento`.
 */
export type AnaliseComBancasDto = components['schemas']['AnaliseComBancasDto'];
export type AnalisesComBancasDto = components['schemas']['AnalisesComBancasDto'];
export type MudancaDoModoDto = components['schemas']['MudancaDaFormaDeEncaminhamentoDto'];

/** O modo de uma análise com o histórico, da mudança mais recente à mais antiga. */
export type ModoDeDistribuicaoDaAnaliseDto = components['schemas']['FormaDeEncaminhamentoDto'];

/** O modo em vigor. Sem definição, `aviso` diz o que vale enquanto isso. */
export type ModoEmVigor = Pick<ModoDeDistribuicaoDaAnaliseDto, 'forma' | 'definida' | 'aviso'>;

export type PedidoDoModoDeDistribuicao = components['schemas']['PedidoDeFormaDeEncaminhamento'];

/** A fase do processo publicado cujas análises se consultam. */
export interface LocalDaFase {
  readonly processoId: string;
  readonly faseId: string;
}
