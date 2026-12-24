import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  ConvocacoesApi,
  type IdentificacaoDaConvocacao,
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';
import { conteudoIgualSemOrdemDeChaves as conteudoIgual } from '@uniplus/shared-utils';
import { type Observable, catchError, map, of, startWith, switchMap } from 'rxjs';

import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { enderecoDo, restricaoDaConvocacao } from './permissao-da-convocacao';

/** O que identifica a leitura: um envio aceito ou um pedido atendido pede outra. */
interface LeituraDosPedidos {
  readonly convocacao: IdentificacaoDaConvocacao;
  readonly codigo: string;
  readonly itensAReenviar: number;
  readonly enviadoEm: string | null;
}

const NENHUM: readonly PedidoDeReenvioDto[] = [];

/**
 * Os pedidos de reenvio do formulário aberto, lidos quando há o que corrigir e o envio é livre; com
 * o envio restrito, o que se pode mudar já vem no resumo. Sem resposta, o formulário segue como
 * estava, com o aviso que leva à página dos pedidos. Provida pela página.
 */
@Injectable()
export class PedidosDoFormulario {
  private readonly api = inject(ConvocacoesApi);
  private readonly leitura = inject(LeituraDaConvocacao);

  private readonly aLer = computed(() => oQueLer(this.leitura.carregada()), {
    equal: conteudoIgual,
  });
  private readonly pedidos = toSignal(
    toObservable(this.aLer).pipe(
      switchMap((alvo) => (alvo ? this.ler(alvo).pipe(startWith(NENHUM)) : of(NENHUM))),
    ),
    { initialValue: NENHUM },
  );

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

function oQueLer(carga: ConvocacaoCarregada | null | undefined): LeituraDosPedidos | null {
  const itensAReenviar = carga?.resumo.itensAReenviar ?? 0;
  if (!carga || itensAReenviar === 0 || restricaoDaConvocacao(carga.resumo)) return null;
  const { processoSeletivoId, convocacaoId, formularioCodigo } = carga.identificacao;
  return {
    convocacao: { processoSeletivoId, convocacaoId },
    codigo: formularioCodigo,
    itensAReenviar,
    enviadoEm: carga.resumo.enviadoEm ?? null,
  };
}
