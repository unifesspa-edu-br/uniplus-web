import {
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDaConvocacao,
  type ItemDoPedidoDeReenvioDto,
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { motivoDeNaoEnviar } from '../impedimento-do-envio';
import { enderecoDo } from '../permissao-da-convocacao';
import { instantePorExtenso } from '../situacao-do-envio';
import { titulosQueDistinguem } from '../titulo-do-formulario';
import {
  type Destino,
  type LinkDoDocumento,
  type LinkDoPedido,
  linkDoDocumento,
  linkDoFormulario,
} from './link-do-formulario';
import { SE_PODE_CORRIGIR, fraseDaSituacao } from './situacao-do-item';

export interface ItemNaTela {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  readonly pessoa: string | null;
  readonly justificativa: JustificativaDoPedido;
  readonly codigoDaSituacao: Codigo;
  readonly situacao: string;
  /** Só o documento que ainda se pode corrigir, num formulário que aceita envio. */
  readonly link: LinkDoDocumento | null;
}

/** A razão que quem conferiu deu para pedir o item. */
export interface JustificativaDoPedido {
  readonly motivo: string | null;
  readonly explicacao: string | null;
}

export interface PedidoNaTela {
  readonly pedidoId: string;
  readonly pedidoEm: string;
  readonly fimDoPrazo: string | null;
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

/** Junta os pedidos do mesmo formulário, na ordem em que a API os manda. */
export function pedidosPorFormulario(
  convocacao: IdentificacaoDaConvocacao,
  pedidos: readonly PedidoDeReenvioDto[],
  resumos: readonly FormularioDaConvocacaoResumoDto[],
): readonly FormularioComPedidos[] {
  const grupos = porCodigoDoFormulario(pedidos);
  const tituloDe = titulosNaTela(resumos, grupos);
  return [...grupos].map(([codigo, doFormulario]) => {
    const envio = envioDo(resumos.find((r) => r.codigo === codigo));
    return formulario({ convocacao, codigo }, tituloDe(codigo), doFormulario, envio);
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
      .filter((p) => p.fimDoPrazo !== null && fins.has(p.pedidoId))
      .filter((p) => fins.get(p.pedidoId) !== p.fimDoPrazo)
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

/** O que o envio do formulário admite agora. */
interface EnvioDoFormulario {
  readonly impedimento: string | null;
  readonly muda: (item: ItemDoPedidoDeReenvioDto) => boolean;
}

function envioDo(resumo?: FormularioDaConvocacaoResumoDto): EnvioDoFormulario {
  const impedimento = resumo ? motivoDeNaoEnviar(resumo) : null;
  return { impedimento, muda: oQueAindaMuda(resumo) };
}

/**
 * Com o envio restrito, só muda o que a API libera: o item já reenviado sai da lista, ainda que a
 * situação dele seja das que se corrigem.
 */
function oQueAindaMuda(resumo?: FormularioDaConvocacaoResumoDto): EnvioDoFormulario['muda'] {
  const liberados = new Set((resumo?.itensLiberados ?? []).map(enderecoDo));
  return (item) =>
    SE_PODE_CORRIGIR.has(item.situacao.codigo) &&
    (liberados.size === 0 || liberados.has(enderecoDo(item)));
}

function formulario(
  destino: Destino,
  titulo: string,
  pedidos: readonly PedidoDeReenvioDto[],
  envio: EnvioDoFormulario,
): FormularioComPedidos {
  const haOQueCorrigir = pedidos.some(({ itens }) => itens.some(envio.muda));
  return {
    codigo: destino.codigo,
    titulo,
    impedimento: envio.impedimento,
    pedidos: pedidos.map((pedido) => pedidoNaTela(destino, pedido, envio)),
    link: haOQueCorrigir ? linkDoFormulario(destino, titulo) : null,
  };
}

function pedidoNaTela(
  destino: Destino,
  pedido: PedidoDeReenvioDto,
  envio: EnvioDoFormulario,
): PedidoNaTela {
  const fimDoPrazo = pedido.fimDoPrazo ? instantePorExtenso(pedido.fimDoPrazo) : null;
  return {
    pedidoId: pedido.pedidoId,
    pedidoEm: instantePorExtenso(pedido.pedidoEm),
    fimDoPrazo,
    itens: pedido.itens.map((item) => itemComLink(destino, item, fimDoPrazo, envio)),
  };
}

/** O item que o envio não muda não manda enviar nem leva ao formulário. */
function itemComLink(
  destino: Destino,
  item: ItemDoPedidoDeReenvioDto,
  fimDoPrazo: string | null,
  envio: EnvioDoFormulario,
): ItemNaTela {
  const semEnvio = envio.impedimento !== null || !envio.muda(item);
  const leva = !semEnvio && item.documento !== undefined;
  return {
    ...itemNaTela(item, fraseDaSituacao(item, fimDoPrazo, semEnvio)),
    link: leva ? linkDoDocumento(destino, item) : null,
  };
}

function itemNaTela(item: ItemDoPedidoDeReenvioDto, situacao: string): Omit<ItemNaTela, 'link'> {
  return {
    itemDoPedidoId: item.itemDoPedidoId,
    nome: item.nome,
    pessoa: item.pessoa?.rotulo ?? null,
    justificativa: justificativaDe(item),
    codigoDaSituacao: item.situacao.codigo,
    situacao,
  };
}

function justificativaDe({ motivo, explicacao }: ItemDoPedidoDeReenvioDto): JustificativaDoPedido {
  return { motivo: motivo?.descricao ?? null, explicacao: explicacao ?? null };
}
