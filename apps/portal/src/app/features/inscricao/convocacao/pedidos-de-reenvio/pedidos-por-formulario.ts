import {
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDaConvocacao,
  type ItemDoPedidoDeReenvioDto,
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { motivoDeNaoEnviar } from '../impedimento-do-envio';
import { rotaDoComprovante } from '../rota-do-comprovante';
import { instantePorExtenso } from '../situacao-do-envio';
import { titulosQueDistinguem } from '../titulo-do-formulario';
import { type Destino, type LinkDoPedido, linkDoFormulario } from './link-do-formulario';
import { fraseDaSituacao } from './situacao-do-item';

export interface ItemNaTela {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  readonly pessoa: string | null;
  readonly justificativa: JustificativaDoPedido;
  readonly codigoDaSituacao: Codigo;
  readonly situacao: string;
  /** Só do item reenviado cujo comprovante já saiu. */
  readonly comprovante: LinkDoPedido | null;
}

/** A razão que quem conferiu deu para pedir o item. */
export interface JustificativaDoPedido {
  readonly motivo: string | null;
  readonly explicacao: string | null;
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
  /** O que a API diz que impede o envio deste formulário agora. */
  readonly impedimento: string | null;
  readonly pedidos: readonly PedidoNaTela[];
  /** Enquanto houver item que ainda se possa corrigir. */
  readonly link: LinkDoPedido | null;
}

const SE_PODE_CORRIGIR: ReadonlySet<Codigo> = new Set([
  Codigo.ABERTO,
  Codigo.ALTERADO_NO_FORMULARIO,
]);

/** Junta os pedidos do mesmo formulário, na ordem em que a API os manda. */
export function pedidosPorFormulario(
  convocacao: IdentificacaoDaConvocacao,
  pedidos: readonly PedidoDeReenvioDto[],
  resumos: readonly FormularioDaConvocacaoResumoDto[],
): readonly FormularioComPedidos[] {
  const grupos = porCodigoDoFormulario(pedidos);
  const tituloDe = titulosNaTela(resumos, grupos);
  return [...grupos].map(([codigo, doFormulario]) => {
    const resumo = resumos.find((r) => r.codigo === codigo);
    const impedimento = resumo ? motivoDeNaoEnviar(resumo) : null;
    return formulario({ convocacao, codigo }, tituloDe(codigo), doFormulario, impedimento);
  });
}

/**
 * O título que o convite e o parecer dão ao formulário, numerado pela ordem da convocação. O que já não
 * está nela leva o título do pedido e é numerado depois deles, sem mudar os que estão.
 */
function titulosNaTela(
  resumos: readonly FormularioDaConvocacaoResumoDto[],
  grupos: ReadonlyMap<string, readonly PedidoDeReenvioDto[]>,
): (codigo: string) => string {
  const fora = [...grupos]
    .filter(([codigo]) => resumos.every((r) => r.codigo !== codigo))
    .map(([codigo, [pedido]]) => ({ codigo, titulo: pedido.formularioTitulo ?? null }));
  const todos = [...resumos, ...fora];
  const dosDeFora = titulosQueDistinguem(todos).slice(resumos.length);
  const titulos = [...titulosQueDistinguem(resumos), ...dosDeFora];
  return (codigo) => titulos[todos.findIndex((f) => f.codigo === codigo)];
}

/**
 * O que anunciar do que já estava na tela: os impedimentos, os fins de prazo e as situações de item que
 * mudaram. O texto do pedido nunca entra.
 */
export function avisoDoQueMudou(
  antes: readonly FormularioComPedidos[],
  depois: readonly FormularioComPedidos[],
): string {
  const frases = [
    ...impedimentosQueMudaram(antes, depois),
    ...prazosQueMudaram(antes, depois),
    ...situacoesQueMudaram(antes, depois),
  ];
  return [...new Set(frases)].join(' ');
}

function impedimentosQueMudaram(
  antes: readonly FormularioComPedidos[],
  depois: readonly FormularioComPedidos[],
): readonly string[] {
  const anteriores = new Map(antes.map((f) => [f.codigo, f.impedimento] as const));
  return depois
    .filter((f) => anteriores.has(f.codigo) && anteriores.get(f.codigo) !== f.impedimento)
    .map((f) => f.impedimento ?? `Você já pode enviar ${f.titulo} de novo.`);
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
  impedimento: string | null,
): FormularioComPedidos {
  return {
    codigo: destino.codigo,
    titulo,
    impedimento,
    pedidos: pedidos.map((pedido) => pedidoNaTela(destino, pedido, impedimento !== null)),
    link: haOQueCorrigir(pedidos) ? linkDoFormulario(destino, titulo) : null,
  };
}

function pedidoNaTela(
  destino: Destino,
  pedido: PedidoDeReenvioDto,
  impedido: boolean,
): PedidoNaTela {
  const fimDoPrazo = instantePorExtenso(pedido.fimDoPrazo);
  return {
    pedidoId: pedido.pedidoId,
    pedidoEm: instantePorExtenso(pedido.pedidoEm),
    fimDoPrazo,
    itens: pedido.itens.map((item) =>
      itemNaTela(destino, item, fraseDaSituacao(item, fimDoPrazo, impedido)),
    ),
  };
}

function itemNaTela(
  destino: Destino,
  item: ItemDoPedidoDeReenvioDto,
  situacao: string,
): ItemNaTela {
  return {
    itemDoPedidoId: item.itemDoPedidoId,
    nome: item.nome,
    pessoa: item.pessoa?.rotulo ?? null,
    justificativa: justificativaDe(item),
    codigoDaSituacao: item.situacao.codigo,
    situacao,
    comprovante: linkDoComprovante(destino, item),
  };
}

function justificativaDe({ motivo, explicacao }: ItemDoPedidoDeReenvioDto): JustificativaDoPedido {
  return { motivo: motivo?.descricao ?? null, explicacao: explicacao ?? null };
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

function haOQueCorrigir(pedidos: readonly PedidoDeReenvioDto[]): boolean {
  return pedidos.some(({ itens }) =>
    itens.some((item) => SE_PODE_CORRIGIR.has(item.situacao.codigo)),
  );
}
