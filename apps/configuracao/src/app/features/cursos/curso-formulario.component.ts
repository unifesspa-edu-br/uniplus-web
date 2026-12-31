import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  DrawerComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import { CursoForm } from './curso-form';
import { idsDeDescricao, textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { mensagemDeErroDoCampoComFormato } from '../../shared/formulario';
import type { GruposDoFormulario } from './grupos-do-curso';

/** O drawer com o formulário de cadastro e edição de curso. */
@Component({
  selector: 'cfg-curso-formulario',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    FalhaDeLeituraComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './curso-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class CursoFormularioComponent {
  readonly aberto = model.required<boolean>();
  readonly form = input.required<FormGroup<CursoForm>>();
  readonly modo = input.required<'criar' | 'editar'>();
  readonly titulo = input.required<string>();
  readonly erro = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly salvando = input.required<boolean>();
  /** Grupos de área do ENEM vindos da API: o select oferece os rótulos e grava o código. */
  readonly grupos = input.required<GruposDoFormulario>();

  readonly salvar = output<void>();
  readonly cancelar = output<void>();

  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  /** Enquanto envia, o botão está indisponível: o clique (e Enter ou Espaço, que o geram) não envia. */
  protected aoClicarEmSalvar(evento: Event): void {
    if (this.salvando()) {
      evento.preventDefault();
    }
  }

  /** O envio do formulário (Enter num campo, por exemplo) também espera o envio em curso. */
  protected aoEnviar(): void {
    if (this.salvando()) {
      return;
    }
    this.salvar.emit();
    if (this.form().invalid) {
      this.foco.focarPrimeiroInvalido();
    }
  }

  protected erroDoCampo(nome: keyof CursoForm): string | null {
    if (nome === 'codigo') {
      return mensagemDeErroDoCampoComFormato(
        this.form().controls.codigo,
        textoDoFormatoDoCodigo(60),
      );
    }
    return mensagemDeErroDoControle(this.form().controls[nome]);
  }

  /** O select do grupo é descrito pela falha da lista e pelo erro do campo, quando há. */
  protected descricaoDoGrupo(): string | null {
    return idsDeDescricao(
      this.aberto() && this.grupos().leitura.visivel() ? 'cfg-curso-grupos-falha' : null,
      this.erroDoCampo('grupoAreaEnem') ? 'cfg-curso-grupo-erro' : null,
    );
  }
}
