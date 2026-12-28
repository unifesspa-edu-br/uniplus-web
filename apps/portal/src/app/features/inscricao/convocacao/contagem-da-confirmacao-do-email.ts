import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';

@Injectable()
export class ContagemDaConfirmacaoDoEmail {
  private readonly destruicao = inject(DestroyRef);
  private inicio = 0;
  private validade = 0;
  private espera = 0;
  private temporizador: ReturnType<typeof setInterval> | null = null;
  readonly segundosParaVencer = signal(0);
  readonly segundosParaNovoCodigo = signal(0);
  readonly anuncio = signal('');

  constructor() {
    this.destruicao.onDestroy(() => this.parar());
  }

  receber(confirmacao: ConfirmacaoDoEmailDto): void {
    this.iniciar(
      confirmacao.ultimoPedido?.segundosParaVencer ?? 0,
      confirmacao.segundosParaNovoCodigo ?? 0,
    );
  }

  receberEspera(segundos: number): void {
    this.atualizar();
    this.iniciar(this.segundosParaVencer(), segundos);
  }

  limpar(): void {
    this.iniciar(0, 0);
  }

  private iniciar(validade: number, espera: number): void {
    this.parar();
    this.inicio = performance.now();
    this.validade = Math.max(0, validade);
    this.espera = Math.max(0, espera);
    this.segundosParaVencer.set(this.validade);
    this.segundosParaNovoCodigo.set(this.espera);
    this.anuncio.set('');
    if (this.validade > 0 || this.espera > 0) {
      this.temporizador = setInterval(() => this.atualizar(), 1000);
    }
  }

  private atualizar(): void {
    const decorrido = Math.floor((performance.now() - this.inicio) / 1000);
    const validadeAnterior = this.segundosParaVencer();
    const esperaAnterior = this.segundosParaNovoCodigo();
    const validade = Math.max(0, this.validade - decorrido);
    const espera = Math.max(0, this.espera - decorrido);
    this.segundosParaVencer.set(validade);
    this.segundosParaNovoCodigo.set(espera);
    this.anunciar(validadeAnterior, validade, esperaAnterior, espera);
    if (validade === 0 && espera === 0) this.parar();
  }

  private anunciar(antes: number, agora: number, esperaAntes: number, espera: number): void {
    const mensagens: string[] = [];
    if (antes > 60 && agora <= 60 && agora > 0) mensagens.push('O código vence em até um minuto.');
    if (antes > 0 && agora === 0) mensagens.push('O código venceu.');
    if (esperaAntes > 0 && espera === 0) mensagens.push('Você pode pedir outro código.');
    if (mensagens.length) this.anuncio.set(mensagens.join(' '));
  }

  private parar(): void {
    if (this.temporizador !== null) clearInterval(this.temporizador);
    this.temporizador = null;
  }
}
