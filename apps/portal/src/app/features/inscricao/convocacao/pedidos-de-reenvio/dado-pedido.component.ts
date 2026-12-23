import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { CampoDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';

import type { DadoDoReenvio } from './dados-do-reenvio';
import { RespostasDoReenvio } from './respostas-do-reenvio';

const CONTROLES = 'input, select, textarea, button';

/** O campo do formulário que a análise pediu de volta, com a resposta que o servidor tem até a pessoa mudá-la. */
@Component({
  selector: 'ptl-dado-pedido',
  standalone: true,
  imports: [CampoDoCandidatoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let campo = dado().campo;
    <fieldset class="dado-pedido" role="none" [disabled]="!podeMudar()">
      <insc-campo-do-candidato
        [id]="id()"
        [noPasso]="campo.noPasso"
        [resposta]="campo.resposta"
        [respostaDaUf]="campo.respostaDaUf"
        [rotuloGravado]="campo.rotuloGravado"
        [fixa]="campo.fixa"
        [diaDoEnvio]="campo.diaDoEnvio"
        [confirmacao]="campo.confirmacao"
        [problemaDaConfirmacao]="problemaDaConfirmacao()"
        [mostrarPendencia]="mostrarPendencia() && (dado().pronto || dado().incompleto)"
        [descricaoDeQuemHospeda]="descritoPor()"
        (respondida)="respostas.responder(dado().lugar, $event)"
        (incompleta)="respostas.marcarIncompleta(dado().lugar, $event)"
        (confirmada)="respostas.confirmar(dado().lugar, $event)"
      />
    </fieldset>
  `,
  styles: `
    :host {
      display: block;
      max-inline-size: 40rem;
    }

    .dado-pedido {
      min-inline-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
  `,
})
export class DadoPedidoComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly respostas = inject(RespostasDoReenvio);

  readonly dado = input.required<DadoDoReenvio>();
  /** O id do controle, único na página. */
  readonly id = input.required<string>();
  /** O texto do pedido e a recusa, que também descrevem o campo. */
  readonly descritoPor = input<string | null>(null);
  readonly podeMudar = input(true);
  /** A pessoa já tentou reenviar: o que falta na resposta mudada passa a aparecer. */
  readonly mostrarPendencia = input(false);

  /** A resposta que a pessoa não mudou não vai no reenvio: não há o que confirmar. */
  protected readonly problemaDaConfirmacao = computed(() =>
    this.dado().pronto ? this.dado().campo.problemaDaConfirmacao : null,
  );

  focar(): void {
    const controle =
      this.host.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      this.host.querySelector<HTMLElement>(CONTROLES);
    controle?.focus();
  }
}
