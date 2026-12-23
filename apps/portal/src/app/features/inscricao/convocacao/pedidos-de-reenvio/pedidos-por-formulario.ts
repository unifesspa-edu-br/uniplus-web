import {
  type IdentificacaoDaConvocacao,
  type IdentificacaoDoFormularioDaConvocacao,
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

/** A exigência de um documento no formulário e, se ela se repete por pessoa da família, a pessoa. */
export interface DocumentoPedido {
  readonly exigenciaId: string;
  readonly ocorrenciaId: string | null;
}

export interface ItemNaTela {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  readonly pessoa: string | null;
  readonly explicacao: string;
  readonly codigoDaSituacao: Codigo;
  readonly situacao: string;
  /** Só do documento que a API ainda aceita de volta. */
  readonly documentoAReenviar: DocumentoPedido | null;
  /** Só do documento cujo prazo terminou, ou que um pedido mais novo substituiu, sem reenvio. */
  readonly documentoSemReenvio: DocumentoPedido | null;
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
  readonly identificacao: IdentificacaoDoFormularioDaConvocacao;
  readonly titulo: string;
  readonly pedidos: readonly PedidoNaTela[];
  /** Enquanto houver dado que ainda se possa corrigir: ele só se corrige no próprio formulário. */
  readonly link: LinkDoPedido | null;
}

const SE_PODE_CORRIGIR: ReadonlySet<Codigo> = new Set([
  Codigo.ABERTO,
  Codigo.ALTERADO_NO_FORMULARIO,
]);

const ACABOU_SEM_REENVIO: ReadonlySet<Codigo> = new Set([
  Codigo.PRAZO_ENCERRADO,
  Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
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
    formulario({ ...convocacao, formularioCodigo: codigo }, titulos[ordem], doFormulario),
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

/** O nome do item com o da pessoa da família, quando ele é de uma. */
export function nomeComAPessoa(nome: string, pessoa: string | null): string {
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
  identificacao: IdentificacaoDoFormularioDaConvocacao,
  titulo: string,
  pedidos: readonly PedidoDeReenvioDto[],
): FormularioComPedidos {
  return {
    identificacao,
    titulo,
    pedidos: pedidos.map((pedido) => pedidoNaTela(identificacao, pedido)),
    link: linkDoFormulario(identificacao, titulo, pedidos),
  };
}

function pedidoNaTela(
  formulario: IdentificacaoDoFormularioDaConvocacao,
  pedido: PedidoDeReenvioDto,
): PedidoNaTela {
  const fimDoPrazo = instantePorExtenso(pedido.fimDoPrazo);
  return {
    pedidoId: pedido.pedidoId,
    pedidoEm: instantePorExtenso(pedido.pedidoEm),
    fimDoPrazo,
    itens: pedido.itens.map((item) => itemNaTela(formulario, item, fimDoPrazo)),
  };
}

function itemNaTela(
  formulario: IdentificacaoDoFormularioDaConvocacao,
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
    ...acoesDoItem(formulario, item),
  };
}

function acoesDoItem(
  formulario: IdentificacaoDoFormularioDaConvocacao,
  item: ItemDoPedidoDeReenvioDto,
): Pick<ItemNaTela, 'documentoAReenviar' | 'documentoSemReenvio' | 'comprovante'> {
  return {
    documentoAReenviar: documentoNaSituacao(item, SE_PODE_CORRIGIR),
    documentoSemReenvio: documentoNaSituacao(item, ACABOU_SEM_REENVIO),
    comprovante: linkDoComprovante(formulario, item),
  };
}

function documentoNaSituacao(
  { documento, pessoa, situacao }: ItemDoPedidoDeReenvioDto,
  situacoes: ReadonlySet<Codigo>,
): DocumentoPedido | null {
  if (!documento || !situacoes.has(situacao.codigo)) return null;
  return { exigenciaId: documento.exigenciaId, ocorrenciaId: pessoa?.ocorrenciaId ?? null };
}

function linkDoComprovante(
  formulario: IdentificacaoDoFormularioDaConvocacao,
  { situacao, numeroDoComprovante: numero, nome, pessoa }: ItemDoPedidoDeReenvioDto,
): LinkDoPedido | null {
  if (situacao.codigo !== Codigo.REENVIADO || !numero) return null;
  return {
    nome: `Ver comprovante ${numero}: ${nomeComAPessoa(nome, pessoa?.rotulo ?? null)}`,
    rota: rotaDoComprovante(formulario, numero),
  };
}

function linkDoFormulario(
  { processoSeletivoId, convocacaoId, formularioCodigo }: IdentificacaoDoFormularioDaConvocacao,
  titulo: string,
  pedidos: readonly PedidoDeReenvioDto[],
): LinkDoPedido | null {
  const haDadoACorrigir = pedidos.some(({ itens }) =>
    itens.some((item) => item.dado && SE_PODE_CORRIGIR.has(item.situacao.codigo)),
  );
  if (!haDadoACorrigir) return null;
  const rota = ['/inscricao', processoSeletivoId, 'convocacoes', convocacaoId, 'formularios'];
  return { nome: `Abrir o formulário: ${titulo}`, rota: [...rota, formularioCodigo] };
}
