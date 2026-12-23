import type { ItemDoReenvioRequest } from '@uniplus/shared-data/selecao';
import {
  type EnvioDasRespostas,
  type LugarDaResposta,
  type RespostaFixa,
  type RespostaPedida,
  RespostasPedidas,
  type SimulacaoDoFormulario,
  type ValorJson,
  chaveDoLugar,
  comRespostaNoLugar,
  estaVazia,
  respostaNoLugar,
} from '@uniplus/shared-inscricao/formulario';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import type { ConvocacaoCarregada } from '../leitura-da-convocacao';
import { respostasDaTela } from '../rascunho-na-tela';
import { type ItemNaTela, nomeComAPessoa } from './pedidos-por-formulario';

/** O que a pessoa respondeu nesta página, pelo código com que o servidor nomeia a resposta. */
export type RespostasDigitadas = ReadonlyMap<string, RespostaDigitada>;

export interface RespostaDigitada {
  readonly valor: ValorJson | undefined;
  /**
   * A versão do formulário na tela quando o servidor recebeu a resposta; nula enquanto ela não foi
   * recebida. A versão seguinte já a traz gravada.
   */
  readonly recebidaNaVersao: string | null;
}

/** O formulário como o servidor o tem e o que a pessoa mudou nele. */
export interface BaseDosDados {
  readonly carga: Pick<ConvocacaoCarregada, 'gravado' | 'dadosConhecidos'>;
  readonly envio: EnvioDasRespostas | null;
  readonly respostasFixas: Readonly<Record<string, RespostaFixa>>;
  readonly digitadas: RespostasDigitadas;
  readonly confirmacoes: Readonly<Partial<Record<string, string>>>;
  /** Os campos cujo conteúdo não forma resposta, pela chave do lugar. */
  readonly incompletas: ReadonlySet<string>;
}

/** Um dado pedido, com o campo do formulário e a resposta como ela vai no reenvio. */
export interface DadoDoReenvio {
  readonly lugar: LugarDaResposta;
  readonly campo: RespostaPedida;
  readonly resposta: ItemDoReenvioRequest['resposta'];
  /**
   * A pessoa mudou a resposta aqui, e ela é diferente da que o servidor tem. O que muda sozinho, como
   * o nome que vem da conta, não vai no reenvio.
   */
  readonly pronto: boolean;
  /** O conteúdo do campo não forma resposta: segura o reenvio, haja ou não resposta gravada. */
  readonly incompleto: boolean;
}

/** Os dados dos itens pelo id do item; não traz o que o formulário não mostra. */
export type DadosDoReenvio = ReadonlyMap<string, DadoDoReenvio>;

/**
 * Os dados que um pedido espera de volta. As regras se avaliam só com o que foi digitado neste pedido:
 * o de outro vai em outro reenvio, e pode nem ir.
 */
export function dadosDoPedido(itens: readonly ItemNaTela[], base: BaseDosDados): DadosDoReenvio {
  const lugares = itens.flatMap(({ dadoAReenviar }) => dadoAReenviar ?? []);
  if (lugares.length === 0) return new Map();
  const respostas = respostasPedidas(lugares, base);
  return new Map(
    itens.flatMap((item) => {
      const dado = dadoDoItem(item, respostas, base);
      return dado ? [[item.itemDoPedidoId, dado]] : [];
    }),
  );
}

/**
 * Os itens que acabaram com uma resposta mudada e não reenviada. A do dado que outro item ainda pede não
 * se perdeu: vale o reenvio por esse outro.
 */
export function itensComRespostaSemReenvio(
  itens: readonly ItemNaTela[],
  base: BaseDosDados,
): ReadonlySet<string> {
  const aindaPedidos = new Set(
    itens.flatMap(({ dadoAReenviar: d }) => (d ? [chaveDoLugar(d)] : [])),
  );
  const perdidos = itens.filter(
    ({ dadoSemReenvio: d }) =>
      d !== null && !aindaPedidos.has(chaveDoLugar(d)) && digitadaPorReenviar(d, base),
  );
  return new Set(perdidos.map((item) => item.itemDoPedidoId));
}

/** Conta também o campo que o formulário deixou de mostrar: o que se digitou nele se perderia. */
export function haRespostaPorReenviar(itens: readonly ItemNaTela[], base: BaseDosDados): boolean {
  return itens.some(({ dadoAReenviar: d }) => d !== null && digitadaPorReenviar(d, base));
}

function respostasPedidas(
  lugares: readonly LugarDaResposta[],
  { carga, envio, respostasFixas, digitadas, confirmacoes }: BaseDosDados,
): RespostasPedidas {
  const { formulario, gravado, municipiosGravados } = carga.gravado;
  const preenchimento = comAsDigitadas(gravado, lugares, digitadas);
  return new RespostasPedidas({
    formulario: formulario.formulario,
    simulacao: { ...preenchimento, pressupostos: carga.dadosConhecidos, envio },
    respostasFixas,
    municipiosGravados,
    confirmacoes,
  });
}

function comAsDigitadas(
  gravado: SimulacaoDoFormulario,
  lugares: readonly LugarDaResposta[],
  digitadas: RespostasDigitadas,
): SimulacaoDoFormulario {
  return lugares.reduce((preenchimento, lugar) => {
    const digitada = digitadas.get(chaveDoLugar(lugar));
    return digitada ? comRespostaNoLugar(preenchimento, lugar, digitada.valor) : preenchimento;
  }, gravado);
}

function dadoDoItem(
  { dadoAReenviar: lugar, pessoa }: ItemNaTela,
  respostas: RespostasPedidas,
  base: BaseDosDados,
): DadoDoReenvio | null {
  const pedida = lugar && respostas.campo(lugar);
  if (!lugar || !pedida) return null;
  const noCorpo = respostasDaTela(base.carga.gravado, respostas.simulacao);
  const resposta = estaVazia(pedida.resposta) ? null : (respostaNoLugar(noCorpo, lugar) ?? null);
  const pronto = digitadaPorReenviar(lugar, base) && !gravadaIgual(resposta, lugar, base);
  const incompleto = base.incompletas.has(chaveDoLugar(lugar));
  const campo = comAPessoaNoRotulo(pedida, pessoa);
  return { lugar, campo, resposta, pronto, incompleto };
}

function jaRecebida(lugar: LugarDaResposta, { digitadas }: BaseDosDados): boolean {
  const digitada = digitadas.get(chaveDoLugar(lugar));
  return digitada !== undefined && digitada.recebidaNaVersao !== null;
}

function digitadaPorReenviar(lugar: LugarDaResposta, base: BaseDosDados): boolean {
  const digitada = base.digitadas.get(chaveDoLugar(lugar));
  if (!digitada || jaRecebida(lugar, base)) return false;
  return !gravadaIgual(digitada.valor, lugar, base);
}

function gravadaIgual(resposta: unknown, lugar: LugarDaResposta, { carga }: BaseDosDados): boolean {
  const gravada = respostaNoLugar(carga.gravado.gravado, lugar);
  return conteudoIgualSemOrdemDeChaves(resposta ?? null, gravada ?? null);
}

/** O mesmo dado pode ser pedido de duas pessoas da família: o rótulo do campo diz de qual delas é. */
function comAPessoaNoRotulo(resposta: RespostaPedida, pessoa: string | null): RespostaPedida {
  const { noPasso } = resposta;
  const { campo } = noPasso;
  const rotulo = nomeComAPessoa(campo.apresentacao.rotulo, pessoa);
  const comPessoa = { ...campo, apresentacao: { ...campo.apresentacao, rotulo } };
  return { ...resposta, noPasso: { ...noPasso, campo: comPessoa } };
}
