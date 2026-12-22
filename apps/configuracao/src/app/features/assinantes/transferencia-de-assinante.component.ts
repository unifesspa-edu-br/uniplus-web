import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import {
  ComboboxComponent,
  DialogComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeitura,
  type UiComboboxGroup,
} from '@uniplus/shared-ui/components';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';
import { estaAtivo } from './rotulos-do-assinante';
import { TransferenciaDeAssinante } from './transferencia-de-assinante';

/** O diálogo que leva um assinante para outra unidade; ele é a própria confirmação. */
@Component({
  selector: 'cfg-transferencia-de-assinante',
  standalone: true,
  imports: [
    ComboboxComponent,
    DialogComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './transferencia-de-assinante.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class TransferenciaDeAssinanteComponent {
  protected readonly transferencia = inject(TransferenciaDeAssinante);
  private readonly escrita = inject(EscritaDosAssinantes);

  protected readonly aberto = computed(() => this.transferencia.assinante() !== null);
  protected readonly transferindo = this.escrita.escrevendo;
  protected readonly convite = computed(() => {
    const assinante = this.transferencia.assinante();
    return assinante !== null && estaAtivo(assinante);
  });
  protected readonly grupos = computed<readonly UiComboboxGroup[]>(() => [
    {
      label: 'Unidades',
      options: this.transferencia
        .destinos()
        .map(({ id, rotulo }) => ({ value: id, label: rotulo })),
    },
  ]);
  private readonly conteudo = viewChild<ElementRef<HTMLElement>>('conteudo');
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.aberto() ? this.transferencia.falhaDasUnidades() : null)),
    pendente: this.transferencia.carregandoUnidades,
    recarregar: () => this.transferencia.recarregarUnidades(),
    destino: () => this.conteudo()?.nativeElement,
  });

  protected aoConfirmar(evento: Event): void {
    if (this.transferindo()) {
      evento.preventDefault();
      return;
    }
    this.transferencia.confirmar();
  }
}
