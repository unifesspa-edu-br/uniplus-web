import {
  DestroyRef,
  Injectable,
  effect,
  inject,
  signal,
  untracked,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ChaveDeSubstituicao,
  comChave,
  distribuirCausas,
  isApiOk,
  type CausaDeCampo,
  type ProblemDetails,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PedidosDeConcessaoApi, type PedidoDeConcessaoDto } from '@uniplus/shared-data/autorizacao';
import { AnexoDoPedidoService, type DesfechoDoAnexo } from './anexo-do-pedido.service';
import { mensagemDaRecusa, mensagemDasDemaisCausas } from './falha-de-servidor';
import { FALHA_INESPERADA } from './mensagens-de-acesso';
import { PedidoDetalheStore } from './pedido-detalhe.store';
import { TermoDoPedido } from './termo/termo-do-pedido';
import { type Acao } from './confirmacoes-do-pedido';
import { LIMITE_DO_MOTIVO } from './motivo-dialog.component';
import { fimDoDia, prazoNoPassado } from './prazo-de-vigencia';
import { descartarRecusasDoServidor, marcarRecusaDoServidor } from '../../shared/formulario';
import { campoDoMotivo } from './versoes/campo-do-motivo';

type EnvioDaDecisao = ReturnType<typeof comChave<PedidoDeConcessaoDto>>;

/** Decisões e envio de documentos de um pedido. */
@Injectable()
export class EdicaoDoPedido {
  private readonly store = inject(PedidoDetalheStore);
  private readonly api = inject(PedidosDeConcessaoApi);
  private readonly anexos = inject(AnexoDoPedidoService);
  private readonly termo = inject(TermoDoPedido);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private readonly router = inject(Router);
  private chave = new ChaveDeSubstituicao();
  /** Cresce quando o pedido aberto muda: a resposta do anterior deixa de valer. */
  private geracaoDaDecisao = 0;
  readonly enviando = signal(false);
  /** Uma decisão foi aceita e o pedido ainda será relido; a página devolve o foco ao fim da leitura. */
  readonly decisaoConcluida = signal(false);
  readonly anexando = signal(false);
  readonly erro = signal<string | null>(null);
  /** A falha de abrir um documento: é consulta, e não leva o título de um envio sem resposta. */
  readonly erroDaAbertura = signal<string | null>(null);
  readonly erroDaRecusa = signal<string | null>(null);
  readonly erroDoAnexo = signal<string | null>(null);
  readonly arquivoDoAnexo = signal<File | null>(null);
  private geracaoDoAnexo = 0;
  /** Cresce quando a abertura de documento em andamento deixa de valer. */
  private geracaoDaAbertura = 0;
  readonly confirmando = signal(false);
  readonly recusando = signal(false);
  readonly acaoPendente = signal<Acao>('aprovar');
  readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(LIMITE_DO_MOTIVO)],
  });
  readonly tentouRecusar = signal(false);
  /** Cresce a cada pedido de foco no campo do motivo; o diálogo o atende. */
  readonly pedidoDeFoco = signal(0);
  readonly prazo = new FormControl('', { nonNullable: true, validators: [prazoNoPassado] });

  constructor() {
    effect(() => {
      this.store.id();
      this.esquecerAbertura();
      this.esquecerAnexo();
      untracked(() => this.esquecerDecisao());
    });
    inject(DestroyRef).onDestroy(() => {
      this.esquecerAbertura();
      this.esquecerAnexo();
    });
  }

  /**
   * Abre o documento numa aba nova. A abertura vale para o pedido e o momento em que foi pedida:
   * depois de outro pedido ou de uma decisão iniciada, a resposta não abre nada nem vira aviso.
   */
  async abrirDocumento(anexoId: string): Promise<void> {
    const id = this.store.id() ?? '';
    const geracao = this.geracaoDaAbertura;
    const aindaVale = () => geracao === this.geracaoDaAbertura && (this.store.id() ?? '') === id;
    const desfecho = await this.anexos.abrir(id, anexoId, aindaVale);
    if (!aindaVale()) return;
    if (desfecho === 'bloqueada') {
      this.erroDaAbertura.set(
        'O navegador bloqueou a abertura do documento. Libere as janelas e tente de novo.',
      );
    } else if (typeof desfecho === 'object') {
      this.erroDaAbertura.set(desfecho.recusa);
    }
  }

  async executar(informaPrazo: boolean): Promise<void> {
    const acao = this.acaoPendente();
    if (acao === 'cancelar') {
      await this.cancelar();
      return;
    }
    const validaAte = acao === 'aprovar' ? this.prazoDaAprovacao(informaPrazo) : null;
    const feito = await this.decidir(() => this.enviarDecisao(acao, validaAte));
    if (feito) this.confirmando.set(false);
  }

  pedirConfirmacao(acao: Acao, informaPrazo: boolean, campoPrazo?: HTMLInputElement): void {
    if (this.indisponivel()) return;
    this.erro.set(null);
    this.esquecerAbertura();
    if (acao === 'aprovar' && informaPrazo) {
      this.prazo.updateValueAndValidity();
      if (this.prazo.invalid) {
        this.prazo.markAsTouched();
        campoPrazo?.focus();
        return;
      }
    }
    this.acaoPendente.set(acao);
    this.confirmando.set(true);
  }

  abrirRecusa(): void {
    if (this.indisponivel()) return;
    this.erroDaRecusa.set(null);
    this.esquecerAbertura();
    this.motivo.reset('');
    this.tentouRecusar.set(false);
    this.recusando.set(true);
  }

  async recusar(podeDecidir: Signal<boolean>): Promise<void> {
    if (this.indisponivel()) return;
    this.erroDaRecusa.set(null);
    const motivo = this.motivoDaRecusa();
    if (motivo === null) return;
    const feito = await this.decidir(() => this.enviarRecusa(motivo), this.erroDaRecusa);
    if (feito) this.recusando.set(false);
    else if (feito === false && !podeDecidir()) {
      this.erro.set(this.erroDaRecusa());
      this.recusando.set(false);
    }
  }

  anexar(arquivo: File | null): Promise<void> {
    if (this.anexando()) return Promise.resolve();
    if (arquivo === null) {
      this.esquecerAnexo();
      return Promise.resolve();
    }
    this.arquivoDoAnexo.set(arquivo);
    this.anexando.set(true);
    this.erroDoAnexo.set(null);
    return this.enviarAnexo(arquivo, this.store.id() ?? null, ++this.geracaoDoAnexo);
  }

  private async enviarAnexo(arquivo: File, id: string | null, geracao: number): Promise<void> {
    try {
      const desfecho = await this.anexos.anexar(id ?? '', arquivo, () => undefined);
      if (this.envioAtual(id, geracao)) this.aoAnexar(desfecho);
    } catch {
      if (this.envioAtual(id, geracao)) this.erroDoAnexo.set(FALHA_INESPERADA);
    } finally {
      if (this.envioAtual(id, geracao)) this.anexando.set(false);
    }
  }

  private envioAtual(id: string | null, geracao: number): boolean {
    return this.geracaoDoAnexo === geracao && (this.store.id() ?? null) === id;
  }

  /** O que foi confirmado ou digitado para um pedido não passa para outro. */
  private esquecerDecisao(): void {
    this.geracaoDaDecisao++;
    this.chave = new ChaveDeSubstituicao();
    this.confirmando.set(false);
    this.recusando.set(false);
    this.enviando.set(false);
    this.decisaoConcluida.set(false);
    this.erro.set(null);
    this.erroDaRecusa.set(null);
    this.motivo.reset('');
    this.tentouRecusar.set(false);
    this.prazo.reset('');
  }

  private esquecerAbertura(): void {
    this.geracaoDaAbertura++;
    this.erroDaAbertura.set(null);
  }

  private esquecerAnexo(): void {
    this.geracaoDoAnexo++;
    this.arquivoDoAnexo.set(null);
    this.erroDoAnexo.set(null);
    this.anexando.set(false);
  }

  focarErroDoMotivo(): void {
    this.pedidoDeFoco.update((n) => n + 1);
  }

  /** O fim do dia do prazo escolhido, quando a etapa admite prazo e ele foi preenchido. */
  private prazoDaAprovacao(informaPrazo: boolean): string | null {
    return informaPrazo && this.prazo.value !== '' ? fimDoDia(this.prazo.value) : null;
  }

  private enviarDecisao(acao: Acao, validaAte: string | null): EnvioDaDecisao {
    const id = this.store.id() ?? '';
    const termo = acao === 'aceitar' ? this.termo.versaoApresentada() : null;
    return comChave(this.chave, { acao, id, validaAte, termo }, (contexto) =>
      acao === 'aceitar'
        ? this.api.aceitar(id, contexto, termo)
        : this.api.aprovar(id, contexto, validaAte),
    );
  }

  /** O motivo digitado, já validado; sem motivo válido, marca o campo e devolve `null`. */
  private motivoDaRecusa(): string | null {
    this.tentouRecusar.set(true);
    descartarRecusasDoServidor(this.motivo);
    const motivo = this.motivo.value.trim();
    if (motivo && this.motivo.valid) return motivo;
    if (!motivo) this.motivo.setErrors({ required: true });
    this.focarErroDoMotivo();
    return null;
  }

  private enviarRecusa(motivo: string): EnvioDaDecisao {
    const id = this.store.id() ?? '';
    return comChave(this.chave, { motivo, id }, (contexto) =>
      this.api.recusar(id, motivo, contexto),
    );
  }

  private aoAnexar(desfecho: DesfechoDoAnexo): void {
    if (!desfecho.ok) {
      this.erroDoAnexo.set(this.anexos.textoDaFalha(desfecho));
      return;
    }
    this.arquivoDoAnexo.set(null);
    this.anexando.set(false);
    this.notificacoes.success('Documento enviado', 'Ele segue para verificação.');
    this.store.recarregar();
  }

  private async cancelar(): Promise<void> {
    if (this.indisponivel()) return;
    await this.enquantoEnvia(async (aindaVale) => {
      try {
        const resultado = await firstValueFrom(this.api.cancelar(this.store.id() ?? ''));
        if (!aindaVale()) return;
        if (isApiOk(resultado)) await this.aoCancelar();
        else this.erro.set(this.texto(resultado.problem));
      } catch {
        if (aindaVale()) this.erro.set(FALHA_INESPERADA);
      }
    });
  }

  private async aoCancelar(): Promise<void> {
    this.notificacoes.success('Pedido cancelado');
    this.confirmando.set(false);
    await this.router.navigate(['/acessos/pedidos']);
  }

  /** Executa uma decisão e relê o pedido; `null` quando o pedido aberto já é outro. */
  private async decidir(enviar: () => EnvioDaDecisao, destinoDoErro = this.erro) {
    if (this.indisponivel()) return false;
    this.erro.set(null);
    return this.enquantoEnvia(async (aindaVale) => {
      try {
        const { resultado } = await enviar();
        return aindaVale() ? this.aplicarDecisao(resultado, destinoDoErro) : null;
      } catch {
        if (!aindaVale()) return null;
        destinoDoErro.set(FALHA_INESPERADA);
        return false;
      }
    });
  }

  private aplicarDecisao(
    resultado: Awaited<EnvioDaDecisao>['resultado'],
    destinoDoErro: WritableSignal<string | null>,
  ): boolean {
    if (resultado.ok) this.aoDecidir(resultado.data);
    else this.aoRecusarADecisao(resultado.problem, destinoDoErro);
    return resultado.ok;
  }

  /** Marca o envio em andamento enquanto a escrita dura, para a tela bloquear outra decisão. */
  private async enquantoEnvia<T>(escrita: (aindaVale: () => boolean) => Promise<T>): Promise<T> {
    const geracao = this.geracaoDaDecisao;
    const aindaVale = () => geracao === this.geracaoDaDecisao;
    this.enviando.set(true);
    try {
      return await escrita(aindaVale);
    } finally {
      if (aindaVale()) this.enviando.set(false);
    }
  }

  private aoDecidir(pedido: PedidoDeConcessaoDto): void {
    this.store.aplicarPedido(pedido);
    this.notificacoes.success('Pedido atualizado');
    this.prazo.reset('');
    this.decisaoConcluida.set(true);
    this.store.recarregar();
  }

  /** O erro do motivo vai ao campo do diálogo de recusa; o resto, ao destino da decisão. */
  private aoRecusarADecisao(
    problema: ProblemDetails,
    destino: WritableSignal<string | null>,
  ): void {
    const noDialogoDeRecusa = destino === this.erroDaRecusa;
    const causas = distribuirCausas(problema.errors, (campo) =>
      noDialogoDeRecusa ? campoDoMotivo(campo) : null,
    );
    const doMotivo = causas.porCampo.get('motivo');
    if (doMotivo !== undefined) this.marcarErrosDoMotivo(doMotivo);
    destino.set(
      mensagemDasDemaisCausas(this.problemas, this.notificacoes, problema, causas.gerais),
    );
    this.store.recarregar();
  }

  private indisponivel(): boolean {
    return this.enviando() || this.store.carregando() || this.store.erro() !== null;
  }

  private marcarErrosDoMotivo(causas: readonly CausaDeCampo[]): void {
    for (const { code, message } of causas) marcarRecusaDoServidor(this.motivo, code, message);
    this.tentouRecusar.set(true);
    this.focarErroDoMotivo();
  }

  private texto(problema: ProblemDetails): string {
    return mensagemDaRecusa(this.problemas, this.notificacoes, problema);
  }
}
