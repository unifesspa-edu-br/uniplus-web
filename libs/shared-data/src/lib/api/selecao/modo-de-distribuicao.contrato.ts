/**
 * O modo de distribuição das pessoas entre as bancas de uma análise: o que a API responde e o que
 * ela recebe. A unidade o define na operação das bancas, fora do edital.
 */
import type { components } from './schema';

export {
  FormaDeEncaminhamentoCodigo as ModoDeDistribuicaoCodigo,
  SituacaoDoFuncionamentoDaBancaCodigo,
} from './schema';

export type ModoComRotulo = components['schemas']['FormaDeEncaminhamento'];
export type BancaDaAnaliseDto = components['schemas']['BancaDaAnaliseDto'];
/** `podeAlterar` é de cada análise: a mesma pessoa altera uma e só consulta outra. */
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
