import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  CpfInputComponent,
  DrawerComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  SpinnerComponent,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { recusasDoControle } from '../../shared/formulario';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { AssinanteForm, CampoDoAssinante, erroDoCampoDoAssinante } from './assinante-form';

/** O painel lateral do cadastro de um assinante. */
@Component({
  selector: 'cfg-assinante-formulario',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    CpfInputComponent,
    DrawerComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinante-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class AssinanteFormularioComponent {
  readonly aberto = model.required<boolean>();
  readonly form = input.required<FormGroup<AssinanteForm>>();
  readonly erro = input.required<string | null>();
  readonly salvando = input.required<boolean>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();

  protected readonly idDoMotivo = computed(() => (this.salvando() ? 'cfg-assinante-motivo' : null));
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  protected aoClicarEmSalvar(evento: Event): void {
    if (this.salvando()) evento.preventDefault();
  }

  protected aoCancelar(): void {
    if (!this.salvando()) this.cancelar.emit();
  }

  protected aoEnviar(): void {
    if (this.salvando()) return;
    this.salvar.emit();
    if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }

  protected erroDoCampo(campo: CampoDoAssinante): string | null {
    return erroDoCampoDoAssinante(this.form(), campo);
  }

  protected recusasDoCampo(campo: CampoDoAssinante): readonly RecusaDoCampo[] {
    return recusasDoControle(this.form().controls[campo]);
  }

  /** A dica, quando o campo tem uma, e o erro, nesta ordem. */
  protected descritoPor(campo: CampoDoAssinante, dica: string | null = null): string | null {
    const erro = this.erroDoCampo(campo) ? `cfg-assinante-${campo}-erro` : null;
    return idsDeDescricao(dica, erro);
  }
}
