import {
  type IdentificacaoDaConvocacao,
  type ItemDoPedidoDeReenvioDto,
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { rotaDoComprovante } from '../rota-do-comprovante';
import { instantePorExtenso } from '../situacao-do-envio';
import { titulosQueDistinguem } from '../titulo-do-formulario';
import { fraseDaSituacao } from './situacao-do-item';

export interface LinkDoPedido {
  readonly nome: string;
  readonly rota: readonly string[];
}

export interface ItemNaTela {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  readonly pessoa: string | null;
  readonly explicacao: string;
  readonly codigoDaSituacao: Codigo;
  readonly situacao: string;
  /** Só do item reenviado cujo comprovante já saiu. */
  readonly comprovante: LinkDoPedido | null;
}

export interface PedidoNaTela {
  readonly pedidoId: string;
  readonly pedidoEm: string;
  readonly fimDoPrazo: string;
  readonly itens: readonly ItemNaTela[];
}

export interface FormularioComPedidos {
  readonly codigo: string;
  readonly titulo: string;
  readonly pedidos: readonly PedidoNaTela[];
  /** Enquanto houver item que ainda se possa corrigir. */
  readonly link: LinkDoPedido | null;
}

/** O formulário de uma convocação, para montar os endereços que saem dele. */
interface Destino {
  readonly convocacao: IdentificacaoDaConvocacao;
  readonly codigo: string;
}

const SE_PODE_CORRIGIR: ReadonlySet<Codigo> = new Set([
  Codigo.ABERTO,
  Codigo.ALTERADO_NO_FORMULARIO,
]);

/** Junta os pedidos do mesmo formulário, na ordem em que a API os manda. */
export function pedidosPorFormulario(
  convocacao: IdentificacaoDaConvocacao,
  pedidos: readonly PedidoDeReenvioDto[],
): readonly FormularioComPedidos[] {
  const grupos = [...porCodigoDoFormulario(pedidos)];
  const titulos = titulosQueDistinguem(
    grupos.map(([, [primeiro]]) => ({ titulo: primeiro.formularioTitulo ?? null })),
  );
  return grupos.map(([codigo, doFormulario], ordem) =>
    formulario({ convocacao, codigo }, titulos[ordem], doFormulario),
  );
}

/**
 * O que anunciar do que já estava na tela: os fins de prazo e as situações de item que mudaram. O texto
 * do pedido nunca entra.
 */
export function avisoDoQueMudou(
  antes: readonly FormularioComPedidos[],
  depois: readonly FormularioComPedidos[],
): string {
  const frases = [...prazosQueMudaram(antes, depois), ...situacoesQueMudaram(antes, depois)];
  return [...new Set(frases)].join(' ');
}

function prazosQueMudaram(
  antes: readonly FormularioComPedidos[],
  depois: readonly FormularioComPedidos[],
): readonly string[] {
  const fins = new Map(
    antes.flatMap((f) => f.pedidos.map((p) => [p.pedidoId, p.fimDoPrazo] as const)),
  );
  return depois.flatMap(({ titulo, pedidos }) =>
    pedidos
      .filter((p) => fins.has(p.pedidoId) && fins.get(p.pedidoId) !== p.fimDoPrazo)
      .map((p) => `O prazo de ${titulo} agora termina em ${p.fimDoPrazo}.`),
  );
}

function situacoesQueMudaram(
  antes: readonly FormularioComPedidos[],
  depois: readonly FormularioComPedidos[],
): readonly string[] {
  const codigos = new Map(
    itensDe(antes).map((i) => [i.itemDoPedidoId, i.codigoDaSituacao] as const),
  );
  return itensDe(depois)
    .filter((i) => codigos.has(i.itemDoPedidoId))
    .filter((i) => codigos.get(i.itemDoPedidoId) !== i.codigoDaSituacao)
    .map((i) => `${nomeComAPessoa(i.nome, i.pessoa)}: ${i.situacao}`);
}

function itensDe(formularios: readonly FormularioComPedidos[]): readonly ItemNaTela[] {
  return formularios.flatMap((f) => f.pedidos.flatMap((p) => p.itens));
}

function nomeComAPessoa(nome: string, pessoa: string | null): string {
  return pessoa ? `${nome}, ${pessoa}` : nome;
}

function porCodigoDoFormulario(
  pedidos: readonly PedidoDeReenvioDto[],
): ReadonlyMap<string, PedidoDeReenvioDto[]> {
  const grupos = new Map<string, PedidoDeReenvioDto[]>();
  for (const pedido of pedidos) {
    const doFormulario = grupos.get(pedido.formularioCodigo);
    if (doFormulario) doFormulario.push(pedido);
    else grupos.set(pedido.formularioCodigo, [pedido]);
  }
  return grupos;
}

function formulario(
  destino: Destino,
  titulo: string,
  pedidos: readonly PedidoDeReenvioDto[],
): FormularioComPedidos {
  return {
    codigo: destino.codigo,
    titulo,
    pedidos: pedidos.map((pedido) => pedidoNaTela(destino, pedido)),
    link: linkDoFormulario(destino, titulo, pedidos),
  };
}

function pedidoNaTela(destino: Destino, pedido: PedidoDeReenvioDto): PedidoNaTela {
  const fimDoPrazo = instantePorExtenso(pedido.fimDoPrazo);
  return {
    pedidoId: pedido.pedidoId,
    pedidoEm: instantePorExtenso(pedido.pedidoEm),
    fimDoPrazo,
    itens: pedido.itens.map((item) => itemNaTela(destino, item, fimDoPrazo)),
  };
}

function itemNaTela(
  destino: Destino,
  item: ItemDoPedidoDeReenvioDto,
  fimDoPrazo: string,
): ItemNaTela {
  return {
    itemDoPedidoId: item.itemDoPedidoId,
    nome: item.nome,
    pessoa: item.pessoa?.rotulo ?? null,
    explicacao: item.explicacao,
    codigoDaSituacao: item.situacao.codigo,
    situacao: fraseDaSituacao(item, fimDoPrazo),
    comprovante: linkDoComprovante(destino, item),
  };
}

function linkDoComprovante(
  { convocacao, codigo }: Destino,
  { situacao, numeroDoComprovante: numero, nome, pessoa }: ItemDoPedidoDeReenvioDto,
): LinkDoPedido | null {
  if (situacao.codigo !== Codigo.REENVIADO || !numero) return null;
  return {
    nome: `Ver comprovante ${numero}: ${nomeComAPessoa(nome, pessoa?.rotulo ?? null)}`,
    rota: rotaDoComprovante({ ...convocacao, formularioCodigo: codigo }, numero),
  };
}

function linkDoFormulario(
  { convocacao, codigo }: Destino,
  titulo: string,
  pedidos: readonly PedidoDeReenvioDto[],
): LinkDoPedido | null {
  const haOQueCorrigir = pedidos.some(({ itens }) =>
    itens.some((item) => SE_PODE_CORRIGIR.has(item.situacao.codigo)),
  );
  if (!haOQueCorrigir) return null;
  const { processoSeletivoId, convocacaoId } = convocacao;
  const rota = ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId, 'formularios'];
  return { nome: `Abrir o formulário: ${titulo}`, rota: [...rota, codigo] };
}
