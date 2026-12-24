import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  ConvocacoesApi,
  type IdentificacaoDaConvocacao,
  type ItemDoPedidoDeReenvioDto,
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';
import type { PedidoDeCorrecao } from '@uniplus/shared-inscricao/formulario';
import { conteudoIgualSemOrdemDeChaves as conteudoIgual } from '@uniplus/shared-utils';
import { type Observable, catchError, map, of, startWith, switchMap } from 'rxjs';

import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { SE_PODE_CORRIGIR } from './pedidos-de-reenvio/situacao-do-item';
import { enderecoDo, restricaoDaConvocacao } from './permissao-da-convocacao';

/** O que identifica a leitura: um envio aceito ou um pedido atendido pede outra. */
interface LeituraDosPedidos {
  readonly convocacao: IdentificacaoDaConvocacao;
  readonly codigo: string;
  readonly itensAReenviar: number;
  readonly enviadoEm: string | null;
}

interface EscolhaDoItem {
  readonly item: string | null;
  readonly envios: number;
}

const NENHUM: readonly PedidoDeReenvioDto[] = [];

/**
 * Os pedidos de reenvio do formulário aberto, lidos quando há o que marcar, com o envio livre, ou
 * quando a pessoa chegou por um item. Sem resposta, o formulário segue como estava, com o aviso que
 * leva à página dos pedidos. Provida pela página.
 */
@Injectable()
export class PedidosDoFormulario {
  private readonly api = inject(ConvocacoesApi);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly gravacao = inject(GravacaoDaConvocacao);

  /** O item do pedido que o endereço aponta. */
  readonly item = signal<string | null>(null);
  /** O item apontado, até a pessoa enviar o formulário: enviado, o pedido sai do cartão. */
  private readonly escolhido = linkedSignal<EscolhaDoItem, string | null>({
    source: () => ({ item: this.item(), envios: this.gravacao.enviosAceitos() }),
    computation: ({ item, envios }, anterior) => {
      if (anterior?.source.item !== item) return item;
      return anterior.source.envios === envios ? anterior.value : null;
    },
  });

  private readonly aLer = computed(() => oQueLer(this.leitura.carregada(), this.escolhido()), {
    equal: conteudoIgual,
  });
  private readonly pedidos = toSignal(
    toObservable(this.aLer).pipe(
      switchMap((alvo) => (alvo ? this.ler(alvo).pipe(startWith(NENHUM)) : of(NENHUM))),
    ),
    { initialValue: NENHUM },
  );

  /** O pedido do documento apontado, enquanto ele ainda se pode corrigir e o envio é aceito. */
  readonly pedidoDeCorrecao = computed<PedidoDeCorrecao | null>(() => {
    const carga = this.leitura.carregada();
    const recusado = carga && restricaoDaConvocacao(carga.resumo)?.caso === 'envio-nao-aceito';
    const itens = this.pedidos().flatMap((pedido) => pedido.itens);
    const apontado = itens.find((item) => item.itemDoPedidoId === this.escolhido());
    return apontado && !recusado ? correcaoDe(apontado) : null;
  });

  /** Os endereços do que ainda se pode corrigir, como as recusas os nomeiam. */
  readonly emAberto = computed<readonly string[]>(() =>
    this.pedidos()
      .flatMap((pedido) => pedido.itens)
      .filter((item) => item.situacao.codigo === SituacaoDoItemDoPedidoCodigo.ABERTO)
      .map(enderecoDo),
  );

  private ler({
    convocacao,
    codigo,
  }: LeituraDosPedidos): Observable<readonly PedidoDeReenvioDto[]> {
    return this.api.listarPedidosDeReenvio(convocacao).pipe(
      map((lido) =>
        lido.ok ? lido.data.pedidos.filter((p) => p.formularioCodigo === codigo) : NENHUM,
      ),
      catchError(() => of(NENHUM)),
    );
  }
}

function correcaoDe(item: ItemDoPedidoDeReenvioDto): PedidoDeCorrecao | null {
  if (!item.documento || !SE_PODE_CORRIGIR.has(item.situacao.codigo)) return null;
  return {
    campo: enderecoDo(item),
    nome: item.nome,
    pessoa: item.pessoa?.rotulo ?? null,
    motivo: item.motivo?.descricao ?? null,
    texto: item.explicacao ?? null,
  };
}

/** Há o que marcar no formulário, com o envio livre, ou a pessoa chegou por um item. */
function precisaDosPedidos(resumo: ConvocacaoCarregada['resumo'], item: string | null): boolean {
  if (item !== null) return true;
  return (resumo.itensAReenviar ?? 0) > 0 && !restricaoDaConvocacao(resumo);
}

function oQueLer(
  carga: ConvocacaoCarregada | null | undefined,
  item: string | null,
): LeituraDosPedidos | null {
  if (!carga || !precisaDosPedidos(carga.resumo, item)) return null;
  const { processoSeletivoId, convocacaoId, formularioCodigo } = carga.identificacao;
  return {
    convocacao: { processoSeletivoId, convocacaoId },
    codigo: formularioCodigo,
    itensAReenviar: carga.resumo.itensAReenviar ?? 0,
    enviadoEm: carga.resumo.enviadoEm ?? null,
  };
}
