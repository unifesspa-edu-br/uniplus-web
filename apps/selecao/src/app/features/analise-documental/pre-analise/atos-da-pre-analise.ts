import { Injectable, computed, inject, signal } from '@angular/core';
import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  PreAnaliseDaBancaApi,
  type ComandoSobreOCadastro,
  type ConclusaoDaPreAnaliseDto,
  type ParecerPreliminarDoRascunhoDto,
  type PedidoNoRascunhoDto,
  type PreAnaliseConcluidaDto,
  type PreAnaliseReabertaDto,
} from '@uniplus/shared-data/selecao';

import { CHAVE_DO_PARECER, mesmoParecer, mesmoPedido } from '../cadastro/partes-do-rascunho';
import { chaveDoItem } from '../cadastro/pontos-do-cadastro';
import { camposDosPedidos, mensagemDoMotivoDoParecer } from '../cadastro/recusas-do-rascunho';
import { TABELA_DA_PRE_ANALISE, errosDaConclusao } from './textos-das-recusas';

/** Como o aviso de envio sem confirmação identifica o comando. */
const IDENTIFICACAO = 'pré-análise';

/** A conclusão e a reabertura do cadastro em tela. */
@Injectable()
export class AtosDaPreAnalise {
  private readonly api = inject(PreAnaliseDaBancaApi);
  readonly conclusao = new EnvioComDesfecho<
    ComandoSobreOCadastro<ConclusaoDaPreAnaliseDto>,
    PreAnaliseConcluidaDto
  >({
    chamar: (comando, contexto) => this.api.concluir(comando, contexto),
    identificar: () => IDENTIFICACAO,
  });
  readonly reabertura = new EnvioComDesfecho<
    ComandoSobreOCadastro<Record<string, never>>,
    PreAnaliseReabertaDto
  >({
    chamar: (comando, contexto) => this.api.reabrir(comando, contexto),
    identificar: () => IDENTIFICACAO,
  });
  /** Só depois de tentar concluir a tela aponta o que falta resolver. */
  readonly tentouConcluir = signal(false);
  /** Entre pedir a conclusão e confirmá-la: o cadastro é lido de novo e nada muda. */
  readonly preparandoConclusao = signal(false);
  /** Os itens cujo pedido a última conclusão não entregou, pelo nome. */
  readonly naoEntregues = signal<readonly string[]>([]);
  /** Enquanto a conclusão não se resolve, o que está preparado não muda. */
  readonly concluindo = computed(
    () =>
      this.preparandoConclusao() ||
      this.conclusao.enviando() ||
      this.conclusao.semConfirmacao() !== null,
  );
  readonly erros = computed(() =>
    errosDaConclusao(this.conclusao.recusa()?.problema ?? null, this.conclusao.enviado()?.pedido),
  );

  /** O motivo da recusa é do que foi enviado: o pedido alterado depois já não o mostra. */
  erroDoPedido(pedido: PedidoNoRascunhoDto | undefined): string {
    if (!pedido) return '';
    const chave = chaveDoItem(pedido);
    const enviados = this.conclusao.enviado()?.pedido.pedidos ?? [];
    const enviado = enviados.find((outro) => chaveDoItem(outro) === chave);
    return enviado && mesmoPedido(enviado, pedido) ? (this.erros().pedidos[chave] ?? '') : '';
  }

  erroDoParecer(parecer: ParecerPreliminarDoRascunhoDto | undefined): string {
    const enviado = this.conclusao.enviado()?.pedido.parecerPreliminar;
    const mesmo =
      parecer &&
      enviado?.motivoId &&
      mesmoParecer({ ...enviado, motivoId: enviado.motivoId }, parecer);
    return mesmo ? (this.erros().parecer[CHAVE_DO_PARECER] ?? '') : '';
  }

  erroDoCampoDoPedido(pedido: PedidoNoRascunhoDto, campo: string): string {
    if (!this.erroDoPedido(pedido)) return '';
    const problema = this.conclusao.recusa()?.problema;
    const corpo = this.conclusao.enviado()?.pedido;
    if (!problema || !corpo) return '';
    return (
      camposDosPedidos(problema, corpo, TABELA_DA_PRE_ANALISE)[chaveDoItem(pedido)]?.[campo] ?? ''
    );
  }

  erroDoMotivoDoParecer(parecer: ParecerPreliminarDoRascunhoDto | undefined): string {
    if (!this.erroDoParecer(parecer)) return '';
    const problema = this.conclusao.recusa()?.problema;
    return problema ? (mensagemDoMotivoDoParecer(problema, TABELA_DA_PRE_ANALISE) ?? '') : '';
  }

  descartar(): void {
    this.tentouConcluir.set(false);
    this.preparandoConclusao.set(false);
    this.naoEntregues.set([]);
    this.conclusao.descartar();
    this.reabertura.descartar();
  }
}
