import { DestroyRef, ErrorHandler, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, catchError, finalize, map, of } from 'rxjs';
import {
  type ApiFailure,
  type ApiResult,
  ChaveDeSubstituicao,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import {
  ConvocacoesApi,
  type IdentificacaoDoPedidoDeReenvio,
  type ReciboDoReenvioDto,
  type ReenvioDoPedidoRequest,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { CONFLITOS } from '../../formulario/recusas-da-inscricao';
import { EnvioDaConvocacao } from '../envio-da-convocacao';
import { LeituraDaConvocacao } from '../leitura-da-convocacao';
import { rotaDoComprovante } from '../rota-do-comprovante';
import type { ItemReenviavel } from './formulario-do-reenvio';
import { LeituraDosPedidos } from './leitura-dos-pedidos';
import { type ItemNaTela, type LinkDoPedido, aindaSeReenvia } from './pedidos-por-formulario';
import { type RecusasDoReenvio, recusasDoReenvio } from './recusas-do-reenvio';
import { RespostasDoReenvio } from './respostas-do-reenvio';

/** Um reenvio como saiu: repeti-lo é mandar exatamente o mesmo. */
interface Reenvio {
  readonly pedido: IdentificacaoDoPedidoDeReenvio;
  readonly itens: readonly ItemNaTela[];
  readonly corpo: ReenvioDoPedidoRequest;
  readonly eTag: string;
}

/** Como terminou o último reenvio de um pedido. */
export type ResultadoDoReenvio = { readonly pedidoId: string } & (
  | {
      readonly tipo: 'recebido';
      readonly itens: readonly string[];
      /** Nulo enquanto a verificação dos arquivos não termina. */
      readonly comprovante: LinkDoPedido | null;
    }
  | {
      readonly tipo: 'recusado';
      readonly recusas: RecusasDoReenvio;
      /** O que foi recusado: a recusa de uma resposta não vale para a que a pessoa puser no lugar. */
      readonly corpo: ReenvioDoPedidoRequest;
    }
  /** O formulário mudou no servidor depois que a tela o leu. */
  | { readonly tipo: 'conflito' }
  /** Não houve resposta: o servidor pode ter recebido. */
  | { readonly tipo: 'semConfirmacao'; readonly reenvio: Reenvio }
);

const RECEBIDO: ReadonlySet<Codigo> = new Set([Codigo.REENVIADO, Codigo.EM_VERIFICACAO]);

/**
 * Reenvia os itens dos pedidos de um formulário, um pedido por vez, porque todos dividem a versão dele.
 * Nada se repete sozinho: sem resposta, vê na lista de pedidos se o servidor recebeu; se não, só a
 * pessoa repete, com o mesmo corpo e a mesma chave. Provida por quem mostra o formulário.
 */
@Injectable()
export class GravacaoDoReenvio {
  private readonly api = inject(ConvocacoesApi);
  private readonly pedidos = inject(LeituraDosPedidos);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private readonly respostas = inject(RespostasDoReenvio);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  private readonly chave = new ChaveDeSubstituicao();
  private readonly pedidoEmCurso = signal<string | null>(null);
  private readonly ultimo = signal<ResultadoDoReenvio | null>(null);
  private readonly contagemDeConcluidos = signal(0);

  /** O pedido cujo reenvio espera a resposta. */
  readonly emCurso = this.pedidoEmCurso.asReadonly();
  readonly resultado = this.ultimo.asReadonly();
  /** O pedido cujo reenvio ficou sem resposta e ainda pode ser repetido. */
  readonly semConfirmacao = computed(() => {
    const ultimo = this.ultimo();
    return ultimo?.tipo === 'semConfirmacao' ? ultimo.pedidoId : null;
  });
  /** Quantos reenvios já tiveram desfecho, aceitos ou não: cada um pede uma nova leitura do formulário. */
  readonly concluidos = this.contagemDeConcluidos.asReadonly();

  reenviar(pedidoId: string, itens: readonly ItemReenviavel[]): void {
    if (this.pedidoEmCurso() !== null) return;
    const reenvio = this.semResposta(pedidoId) ?? this.novoReenvio(pedidoId, itens);
    if (reenvio === null) return;
    this.ultimo.set(null);
    this.pedidoEmCurso.set(pedidoId);
    this.pedir(reenvio)
      .pipe(
        map((resposta) => this.concluir(resposta, reenvio)),
        catchError(() => of(this.respostaIlegivel(reenvio))),
        finalize(() => this.pedidoEmCurso.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.pedidos.relerEmSegundoPlano());
  }

  /** O que a lista relida diz do reenvio que ficou sem resposta: tudo é recebido junto, ou nada. */
  conferirSemConfirmacao(atuais: readonly ItemNaTela[]): void {
    const ultimo = this.ultimo();
    if (ultimo?.tipo !== 'semConfirmacao') return;
    const enviados = new Set(ultimo.reenvio.itens.map((item) => item.itemDoPedidoId));
    const itens = atuais.filter((item) => enviados.has(item.itemDoPedidoId));
    const recebido = itens.find((item) => RECEBIDO.has(item.codigoDaSituacao));
    if (recebido) this.receber(ultimo.reenvio, recebido.comprovante);
    else if (!itens.some(aindaSeReenvia)) this.desistir();
  }

  /** O resultado já não corresponde ao que está na tela. O reenvio sem confirmação continua valendo. */
  esquecerResultado(): void {
    if (this.semConfirmacao() === null) this.ultimo.set(null);
  }

  private semResposta(pedidoId: string): Reenvio | null {
    const ultimo = this.ultimo();
    const eDestePedido = ultimo?.tipo === 'semConfirmacao' && ultimo.pedidoId === pedidoId;
    return eDestePedido ? ultimo.reenvio : null;
  }

  private novoReenvio(pedidoId: string, prontos: readonly ItemReenviavel[]): Reenvio | null {
    const carga = this.leitura.carregada();
    if (carga === null || prontos.length === 0) return null;
    const itens = prontos.map(({ item }) => item);
    const corpo = { itens: prontos.map(({ noCorpo }) => noCorpo) };
    return { pedido: { ...carga.identificacao, pedidoId }, itens, corpo, eTag: carga.eTag };
  }

  private pedir({ pedido, corpo, eTag }: Reenvio): Observable<ApiResult<ReciboDoReenvioDto>> {
    const contexto = this.chave.contextoPara([pedido.pedidoId, corpo, eTag]);
    return this.api.reenviarItensPedidos(pedido, corpo, eTag, contexto);
  }

  private concluir(resposta: ApiResult<ReciboDoReenvioDto>, reenvio: Reenvio): void {
    if (resposta.ok) {
      this.receber(reenvio, this.linkDoComprovante(resposta.data));
      return;
    }
    const semConfirmacao = this.chave.recusada(resposta);
    if (CONFLITOS.has(resposta.problem.code)) {
      this.encerrar({ tipo: 'conflito', pedidoId: reenvio.pedido.pedidoId });
    } else if (semConfirmacao) {
      this.aguardarConfirmacao(reenvio);
    } else {
      this.recusar(resposta, reenvio);
    }
  }

  private linkDoComprovante({ numeroDoComprovante }: ReciboDoReenvioDto): LinkDoPedido | null {
    const formulario = this.leitura.carregada()?.identificacao;
    if (!formulario || numeroDoComprovante === undefined) return null;
    const rota = rotaDoComprovante(formulario, numeroDoComprovante);
    return { nome: `Ver comprovante ${numeroDoComprovante}`, rota };
  }

  /** O que a tela guardava dos itens era do reenvio que acabou: daqui em diante vale o que se ler. */
  private receber({ pedido, itens }: Reenvio, comprovante: LinkDoPedido | null): void {
    this.chave.renovar();
    this.envio()?.esquecerOQueFoiEnviado();
    this.respostas.receber(itens);
    this.encerrar({
      tipo: 'recebido',
      pedidoId: pedido.pedidoId,
      itens: itens.map((item) => item.itemDoPedidoId),
      comprovante,
    });
    this.pedidos.anuncio.dizer('Itens recebidos.');
  }

  private recusar({ problem }: ApiFailure, { pedido, itens, corpo }: Reenvio): void {
    const titulo = this.problemas.resolve(problem).title;
    const recusas = recusasDoReenvio(problem, titulo, itens);
    this.encerrar({ tipo: 'recusado', pedidoId: pedido.pedidoId, recusas, corpo });
  }

  /** O prazo terminou, ou outro pedido tomou o lugar deste, antes de o reenvio chegar. */
  private desistir(): void {
    this.chave.renovar();
    this.encerrar(null);
  }

  private encerrar(resultado: ResultadoDoReenvio | null): void {
    this.ultimo.set(resultado);
    this.contagemDeConcluidos.update((n) => n + 1);
  }

  private aguardarConfirmacao(reenvio: Reenvio): void {
    this.ultimo.set({ tipo: 'semConfirmacao', pedidoId: reenvio.pedido.pedidoId, reenvio });
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(reenvio: Reenvio): void {
    this.erros.handleError(new Error('Não foi possível ler a resposta do reenvio.'));
    this.aguardarConfirmacao(reenvio);
  }
}
