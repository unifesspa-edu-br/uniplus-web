import { idsDeDescricao, textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AlertComponent, DrawerComponent, SpinnerComponent } from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import {
  LIMITE_DO_CODIGO_DO_RECURSO_DE_ACESSIBILIDADE,
  RecursoAcessibilidadeForm,
  mensagemDoCampo,
} from './recurso-acessibilidade-form';

@Component({
  selector: 'cfg-recurso-acessibilidade-formulario',
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recurso-acessibilidade-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class RecursoAcessibilidadeFormularioComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly ajudaDoCodigo = textoDoFormatoDoCodigo(
    LIMITE_DO_CODIGO_DO_RECURSO_DE_ACESSIBILIDADE,
  );
  readonly aberto = model.required<boolean>();
  readonly avisoDoNome = input('');
  readonly form = input.required<FormGroup<RecursoAcessibilidadeForm>>();
  readonly titulo = input.required<string>();
  readonly erro = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly modo = input.required<'criar' | 'editar'>();
  readonly salvando = input.required<boolean>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();
  protected readonly rotuloDoBotao = computed(() => {
    if (this.salvando()) return 'Salvando...';
    return this.modo() === 'criar' ? 'Criar recurso' : 'Salvar recurso';
  });
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  protected erroDoCampo(nome: keyof RecursoAcessibilidadeForm): string | null {
    return mensagemDoCampo(this.form().controls[nome]);
  }

  protected aoEnviar(): void {
    if (this.salvando()) return;
    this.salvar.emit();
    if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }
}
