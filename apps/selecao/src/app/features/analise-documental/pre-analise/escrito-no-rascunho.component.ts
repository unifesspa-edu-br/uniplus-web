import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import type { SituacaoDaGravacao } from '../cadastro/mudancas-por-gravar';

/** Um pedido ou parecer como se lê: o motivo por extenso e o texto, que pode faltar. */
export interface EscritoNoRascunho {
  readonly motivo: string;
  readonly texto?: string;
}

export const MOTIVO_FORA_DO_EDITAL = 'O edital não traz mais este motivo';

export function motivoPorExtenso(
  motivos: Readonly<Partial<Record<string, string>>>,
  id: string,
): string {
  return motivos[id] ?? MOTIVO_FORA_DO_EDITAL;
}

/** O que está preparado e não entregue, com o que está gravado ao lado enquanto forem diferentes. */
@Component({
  selector: 'sel-escrito-no-rascunho',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status">{{ frase() }}</p>
    @for (parte of partes(); track parte.complemento) {
      <ui-valor-em-consulta
        [rotulo]="'Motivo' + parte.complemento"
        [valor]="parte.escrito.motivo"
      />
      <ui-valor-em-consulta
        [rotulo]="rotuloDoTexto() + parte.complemento"
        [valor]="parte.escrito.texto"
      />
    }
  `,
  host: { class: 'form-grid form-grid--1col' },
})
export class EscritoNoRascunhoComponent {
  readonly rotuloDoTexto = input.required<string>();
  /** Nulo quando a pessoa retirou o que estava gravado. */
  readonly escrito = input.required<EscritoNoRascunho | null>();
  readonly gravado = input.required<EscritoNoRascunho | null>();
  /** Ausente quando não há mudança por gravar. */
  readonly situacao = input.required<SituacaoDaGravacao | undefined>();

  protected readonly partes = computed(() => {
    const escrito = this.escrito();
    const gravado = this.gravado();
    const compara = this.situacao() !== undefined && gravado !== null;
    return [
      ...(escrito ? [{ complemento: compara ? ' (escrito aqui)' : '', escrito }] : []),
      ...(compara ? [{ complemento: ' (gravado)', escrito: gravado }] : []),
    ];
  });

  protected readonly frase = computed(() => {
    const situacao = this.situacao();
    const retirada = this.escrito() === null;
    if (!situacao) return 'Gravado. A pessoa candidata recebe quando você concluir a pré-análise.';
    if (situacao.situacao === 'gravando') return retirada ? 'Retirando.' : 'Gravando.';
    const pendente = retirada ? 'Retirada ainda não gravada' : 'Ainda não gravado';
    return situacao.situacao === 'falha' ? `${pendente}: ${situacao.motivo}` : `${pendente}.`;
  });
}
