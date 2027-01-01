import { idsDeDescricao, textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ModeloFormularioView, TipoProcessoDto } from '@uniplus/shared-data/configuracao';
import {
  AlertComponent,
  DrawerComponent,
  FalhaDeLeituraDoCampoComponent,
  SpinnerComponent,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import {
  LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO,
  CampoDeTextoDaCriacao,
  CriacaoForm,
  mensagemDoCampo,
} from './modelo-formulario-form';

@Component({
  selector: 'cfg-modelo-formulario-criacao',
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    FalhaDeLeituraDoCampoComponent,
    SpinnerComponent,
    TituloDoAvisoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modelo-formulario-criacao.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class ModeloFormularioCriacaoComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly ajudaDoCodigo = textoDoFormatoDoCodigo(
    LIMITE_DO_CODIGO_DO_MODELO_DE_FORMULARIO,
  );
  readonly avisoDoNome = input('');
  readonly form = input.required<FormGroup<CriacaoForm>>();
  readonly aberto = input.required<boolean>();
  readonly salvando = input.required<boolean>();
  readonly erroDaCriacao = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly tiposDeProcesso = input.required<readonly TipoProcessoDto[]>();
  /** A leitura dos tipos, que o aviso da página deixa inerte atrás do drawer modal. */
  readonly leituraDosTipos = input.required<LeituraAcompanhada>();
  readonly abertoChange = output<boolean>();
  readonly criar = output<void>();
  readonly modelos = input.required<readonly ModeloFormularioView[]>();
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  protected erro(campo: CampoDeTextoDaCriacao): string | null {
    return mensagemDoCampo(this.form().controls[campo], campo === 'tipoProcessoCodigo' ? 80 : 60);
  }

  protected aoEnviar(): void {
    if (this.salvando()) return;
    this.criar.emit();
    if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }
}
