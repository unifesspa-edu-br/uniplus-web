import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { idsDescritivos } from '@uniplus/shared-inscricao/formulario';
import { ComboboxComponent } from '@uniplus/shared-ui/components';
import type { OfertaDaInscricao } from '../oferta-da-inscricao';

@Component({
  selector: 'ptl-campo-de-curso',
  standalone: true,
  imports: [ComboboxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: contents;
    }
    .inscricao-oferta {
      max-inline-size: 32rem;
    }
    .nome-da-oferta {
      overflow-wrap: anywhere;
    }
  `,
  template: `
    <div class="field inscricao-oferta">
      <label class="field__label" [class.is-required]="obrigatorio()" [attr.for]="campo.campoId">{{
        rotulo()
      }}</label>
      <ui-combobox
        #campo
        [rotulo]="rotulo()"
        [grupos]="grupos()"
        [value]="escolhida() ?? ''"
        [disabled]="desabilitado()"
        [invalido]="!!erro()"
        [descritoPor]="descricao()"
        [obrigatorio]="obrigatorio()"
        textoSemResultado="Nenhum curso encontrado."
        (valueChange)="escolher.emit($event || null)"
      />
      @if (nome(); as nome) {
        <p class="nome-da-oferta">{{ nome }}</p>
      }
      <ng-content />
      @if (erro(); as mensagem) {
        <span class="field__error" [id]="erroId()">{{ mensagem }}</span>
      }
    </div>
  `,
})
export class CampoDeCursoComponent {
  readonly ofertas = input.required<readonly OfertaDaInscricao[]>();
  readonly escolhida = input<string | null>(null);
  readonly rotulo = input.required<string>();
  readonly obrigatorio = input(false);
  readonly desabilitado = input(false);
  readonly erro = input<string | null>(null);
  readonly erroId = input.required<string>();
  readonly descritoPor = input<string | null>(null);
  readonly textoNenhuma = input<string | null>(null);
  readonly escolher = output<string | null>();
  protected readonly descricao = computed(() =>
    idsDescritivos([this.descritoPor(), this.erro() ? this.erroId() : null]),
  );
  protected readonly nome = computed(
    () => this.ofertas().find((oferta) => oferta.id === this.escolhida())?.nome,
  );
  protected readonly grupos = computed(() => {
    const textoNenhuma = this.textoNenhuma();
    return [
      {
        label: '',
        options: [
          ...(textoNenhuma ? [{ value: '', label: textoNenhuma }] : []),
          ...this.ofertas().map((oferta) => ({ value: oferta.id, label: oferta.nome })),
        ],
      },
    ];
  });
}
