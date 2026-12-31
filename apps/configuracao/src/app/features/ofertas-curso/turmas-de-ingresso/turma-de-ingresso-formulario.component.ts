import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  DrawerComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  SpinnerComponent,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { acompanharFocoDoEnvio } from '../../../shared/foco';
import { recusasDoControle } from '../../../shared/formulario';
import {
  CampoDaTurma,
  PERIODOS_DE_INGRESSO,
  TurmaForm,
  dicaDoTotalDeVagas,
  erroDoCampoDaTurma,
} from './turma-de-ingresso-form';

@Component({
  selector: 'cfg-turma-de-ingresso-formulario',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './turma-de-ingresso-formulario.component.html',
  styleUrl: '../../../shared/sobreposicao/sobreposicao.css',
})
export class TurmaDeIngressoFormularioComponent {
  readonly aberto = model.required<boolean>();
  readonly form = input.required<FormGroup<TurmaForm>>();
  readonly modo = input.required<'criar' | 'editar'>();
  readonly titulo = input.required<string>();
  readonly vagasAnuais = input.required<number | null>();
  readonly erro = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly salvando = input.required<boolean>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();

  protected readonly periodos = PERIODOS_DE_INGRESSO;
  protected readonly idDoMotivo = computed(() => (this.salvando() ? 'cfg-turma-motivo' : null));
  protected readonly dicaDasVagas = computed(() => dicaDoTotalDeVagas(this.vagasAnuais()));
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

  protected erroDoCampo(campo: CampoDaTurma): string | null {
    return erroDoCampoDaTurma(this.form(), campo);
  }

  protected recusasDoCampo(campo: CampoDaTurma): readonly RecusaDoCampo[] {
    return recusasDoControle(this.form().controls[campo]);
  }

  /** A dica, quando o campo tem uma, e o erro, nesta ordem. */
  protected descritoPor(campo: CampoDaTurma, dica: string | null = null): string | null {
    const erro = this.erroDoCampo(campo) ? `cfg-turma-${campo}-erro` : null;
    return idsDeDescricao(dica, erro);
  }
}
