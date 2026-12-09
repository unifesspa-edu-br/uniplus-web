import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { mediaQuerySignal } from '@uniplus/shared-core/dom';
import { focarEmAlgum } from '../alerta-nova-tentativa/destino-do-foco';
import { SegmentedComponent, type UiSegmentedOption } from '../segmented/segmented';

export type UiListaOuCards = 'lista' | 'cards';

const OPCOES: readonly UiSegmentedOption<UiListaOuCards>[] = [
  { value: 'lista', label: 'Lista', icon: 'pi-list' },
  { value: 'cards', label: 'Cards', icon: 'pi-th-large' },
];

function lerEscolha(chave: string): UiListaOuCards {
  try {
    return localStorage.getItem(chave) === 'cards' ? 'cards' : 'lista';
  } catch {
    return 'lista';
  }
}

function salvarEscolha(chave: string, valor: UiListaOuCards): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Storage pode estar indisponível em navegação privada.
  }
}

@Component({
  selector: 'ui-alternador-lista-cards',
  standalone: true,
  imports: [SegmentedComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (controleVisivel()) {
      <ui-segmented
        accessibleName="Alternar entre lista e cards"
        [choices]="opcoes"
        [selectedValue]="escolha()"
        (selectedValueChange)="escolher($event)"
      />
    }
  `,
})
export class AlternadorListaCardsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly documento = inject(DOCUMENT);
  readonly chaveDeArmazenamento = input.required<string>();
  private readonly telaEstreita = mediaQuerySignal('(max-width: 599.98px)');
  protected readonly controleVisivel = signal(!this.telaEstreita());
  protected readonly opcoes = OPCOES;
  protected readonly escolha = linkedSignal(() => lerEscolha(this.chaveDeArmazenamento()));
  readonly modo = computed<UiListaOuCards>(() => (this.telaEstreita() ? 'lista' : this.escolha()));

  constructor() {
    effect(() => salvarEscolha(this.chaveDeArmazenamento(), this.escolha()));
    effect(() => this.mostrarOuEsconderControle(this.telaEstreita()));
  }

  /** O foco sai do controle antes de o controle sair da página. */
  private mostrarOuEsconderControle(estreita: boolean): void {
    if (estreita && this.host.nativeElement.contains(this.documento.activeElement)) {
      focarEmAlgum(this.documento.querySelector<HTMLElement>('h1'));
    }
    this.controleVisivel.set(!estreita);
  }

  protected escolher(valor: UiListaOuCards | null): void {
    if (valor !== null) this.escolha.set(valor);
  }
}
