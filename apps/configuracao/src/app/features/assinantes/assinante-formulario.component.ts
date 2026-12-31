import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  CpfInputComponent,
  DrawerComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  SpinnerComponent,
  type RecusaDoCampo,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { recusasDoControle } from '../../shared/formulario';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { AssinanteForm, CampoDoAssinante, erroDoCampoDoAssinante } from './assinante-form';

/** O painel lateral do cadastro e da alteração de um assinante. */
@Component({
  selector: 'cfg-assinante-formulario',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    CpfInputComponent,
    DrawerComponent,
    FalhaDeLeituraComponent,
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
  readonly modo = input<'criar' | 'editar'>('criar');
  /** Na alteração, só há o que salvar depois de lidos o cadastro e os contatos. */
  readonly pronta = input(true);
  readonly cpfMascarado = input('');
  readonly avisoDoConvite = input<string | null>(null);
  /** O estado da leitura que a alteração faz; o cadastro não lê nada. */
  readonly falhaDaLeitura = input<string | null>(null);
  readonly lendo = input(false);
  readonly lerDeNovo = output<void>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();

  protected readonly editando = computed(() => this.modo() === 'editar');
  protected readonly bloqueado = computed(() => this.salvando() || !this.pronta());
  protected readonly idDoMotivo = computed(() => (this.bloqueado() ? this.id('motivo') : null));
  protected readonly motivo = computed(() => {
    if (this.salvando()) {
      return this.editando()
        ? 'Aguarde: o assinante está sendo salvo.'
        : 'Aguarde: o assinante está sendo cadastrado.';
    }
    if (this.pronta()) return null;
    return this.falhaDaLeitura()
      ? 'Carregue os dados do assinante para salvar.'
      : 'Aguarde: os dados do assinante estão sendo carregados.';
  });
  private readonly primeiroCampo = viewChild<ElementRef<HTMLInputElement>>('primeiroCampo');
  protected readonly leitura = acompanharLeitura({
    falha: this.falhaDaLeitura,
    pendente: this.lendo,
    recarregar: () => this.lerDeNovo.emit(),
    destino: () => this.primeiroCampo()?.nativeElement,
  });
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  /** Os dois painéis ficam na página ao mesmo tempo: cada um tem os próprios `id`. */
  protected id(parte: string): string {
    return this.editando() ? `cfg-assinante-alteracao-${parte}` : `cfg-assinante-${parte}`;
  }

  protected aoClicarEmSalvar(evento: Event): void {
    if (this.bloqueado()) evento.preventDefault();
  }

  protected aoCancelar(): void {
    if (!this.salvando()) this.cancelar.emit();
  }

  protected aoEnviar(): void {
    if (this.bloqueado()) return;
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
    const erro = this.erroDoCampo(campo) ? this.id(`${campo}-erro`) : null;
    return idsDeDescricao(dica, erro);
  }
}
