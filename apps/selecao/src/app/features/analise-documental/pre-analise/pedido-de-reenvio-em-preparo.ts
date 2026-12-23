import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, Validators, type AbstractControl } from '@angular/forms';
import {
  PreAnaliseDaBancaApi,
  type ComandoDaPreAnalise,
  type PedidoDeReenvioDto,
} from '@uniplus/shared-data/selecao';

import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { ComandoSobreOCadastro } from './comando-sobre-o-cadastro';

export const LIMITE_DA_EXPLICACAO = 500;

function textoPreenchido(controle: AbstractControl<string>) {
  return controle.value.trim() === '' ? { required: true } : null;
}

/**
 * O pedido de reenvio que a pessoa está escrevendo. O texto fica aqui, e só na memória, para não
 * se perder sem aviso se o cadastro sair da tela.
 */
@Injectable()
export class PedidoDeReenvioEmPreparo {
  private readonly api = inject(PreAnaliseDaBancaApi);
  private readonly escolhido = signal<PontoEnviado | null>(null);
  private readonly visivel = signal(false);
  readonly ponto = this.escolhido.asReadonly();
  readonly aberto = this.visivel.asReadonly();
  readonly texto = new FormControl('', {
    nonNullable: true,
    validators: [textoPreenchido, Validators.maxLength(LIMITE_DA_EXPLICACAO)],
  });
  private readonly digitado = toSignal(this.texto.valueChanges, { initialValue: '' });
  readonly caracteres = computed(() => this.digitado().length);
  readonly textoNaoRegistrado = computed(() => this.digitado().trim());
  readonly comando = new ComandoSobreOCadastro<ComandoDaPreAnalise<PedidoDeReenvioDto>>(
    (comando, contexto) => this.api.pedirReenvio(comando, contexto),
  );
  /** `id` do texto que explica por que não se pede reenvio neste cadastro. */
  readonly idDoMotivoGeral = 'motivo-para-nao-pedir-reenvio';

  /** Com um envio sem confirmação, reabre esse envio em vez de começar outro. */
  abrir(ponto: PontoEnviado): void {
    if (!this.comando.semConfirmacao()) {
      this.descartar();
      this.escolhido.set(ponto);
    }
    this.visivel.set(true);
  }

  fechar(): void {
    this.visivel.set(false);
    if (!this.comando.semConfirmacao()) this.texto.reset();
  }

  descartar(): void {
    this.visivel.set(false);
    this.escolhido.set(null);
    this.texto.reset();
    this.comando.descartar();
  }
}
