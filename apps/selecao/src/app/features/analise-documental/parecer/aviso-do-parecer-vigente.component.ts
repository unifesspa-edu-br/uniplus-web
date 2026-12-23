import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';

import { type DocumentoDoCadastro } from '../cadastro/documento-do-cadastro';
import { seDecide } from './documento-do-parecer';
import { divergenciasDoVigente } from './parecer-vigente';

/** Diz que o formulário altera o parecer registrado e o que dele já não cabe no cadastro. */
@Component({
  selector: 'sel-aviso-do-parecer-vigente',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>
      O formulário está preenchido com o parecer registrado. Um novo registro substitui o anterior,
      o que é possível até a publicação do resultado.
    </p>
    @if (cadastro().rascunhoDaConferencia) {
      <p>A lista de conferência mostra as marcações gravadas depois dele.</p>
    }
    @if (divergencias(); as diferenca) {
      <ui-alert variant="warning" heading="O parecer registrado não cabe inteiro no cadastro atual">
        @if (diferenca.retirados.length > 0) {
          <p>{{ fraseDosRetirados() }}</p>
          @for (item of diferenca.retirados; track item.itemId) {
            @if (item.texto) {
              <p>Texto que estava registrado: {{ item.texto }}</p>
            }
            @if (item.itensDoEdital.length > 0) {
              <p>Itens do edital que estavam indicados: {{ item.itensDoEdital.join('; ') }}.</p>
            }
          }
        }
        @if (diferenca.semMotivo.length > 0) {
          <p>
            Escolha de novo o motivo, porque o registrado já não é oferecido:
            {{ diferenca.semMotivo.join('; ') }}.
          </p>
        }
        @if (diferenca.aceiteSemMotivo) {
          <p>Escolha de novo o motivo do aceite: o registrado já não é oferecido.</p>
        }
        @if (diferenca.conferenciaRetirada) {
          <p>A lista de conferência mudou: as respostas dos itens que saíram não aparecem.</p>
        }
      </ui-alert>
    }
  `,
})
export class AvisoDoParecerVigenteComponent {
  readonly cadastro = input.required<CadastroAbertoDto>();
  readonly documentos = input.required<readonly DocumentoDoCadastro[]>();
  protected readonly divergencias = computed(() =>
    divergenciasDoVigente(this.cadastro(), this.documentos().filter(seDecide)),
  );
  protected readonly fraseDosRetirados = computed(() => {
    const quantos = this.divergencias()?.retirados.length ?? 0;
    return quantos === 1
      ? '1 documento decidido no parecer registrado já não faz parte do cadastro.'
      : `${quantos} documentos decididos no parecer registrado já não fazem parte do cadastro.`;
  });
}
