import { InjectionToken, type Signal } from '@angular/core';

import type { ConfirmacaoDoEmailComponent } from './confirmacao-do-email.component';
import type { ValorJson } from './interpretador/regras-do-formulario';

export interface ConfirmacaoDoEmailNoFormulario {
  readonly resposta: Signal<ReturnType<ConfirmacaoDoEmailComponent['resposta']>>;
  readonly confirmado: Signal<boolean>;
  readonly enderecoDoPedidoCorresponde: Signal<boolean>;
  readonly segundosParaVencer: Signal<number>;
  readonly segundosParaNovoCodigo: Signal<number>;
  readonly anuncio: Signal<string>;
  readonly recusasDoPedido: Signal<readonly string[]>;
  readonly recusasDaConfirmacao: Signal<readonly string[]>;
  readonly motivoParaNaoPedir: Signal<string>;
  readonly motivoParaNaoConfirmar: Signal<string>;
  readonly manual: Signal<ReturnType<ConfirmacaoDoEmailComponent['manual']>>;
  pedirCodigo(): void;
  confirmar(codigo: string): void;
  enderecoAlterado(valor: ValorJson | undefined): void;
}

export const CONFIRMACAO_DO_EMAIL_NO_FORMULARIO =
  new InjectionToken<ConfirmacaoDoEmailNoFormulario>('Confirmação do e-mail no formulário');
