import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CampusDto } from '@uniplus/shared-data/configuracao';
import {
  AlertComponent,
  type CatalogoAcompanhado,
  DrawerComponent,
  EnderecoGeoComponent,
  FalhaDeLeituraDoCampoComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { carregarVocabulario } from '../../shared/vocabulario-de-configuracao';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import { LocalOfertaForm } from './local-oferta-form';

@Component({
  selector: 'cfg-local-oferta-formulario',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    EnderecoGeoComponent,
    SpinnerComponent,
    FalhaDeLeituraDoCampoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './local-oferta-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class LocalOfertaFormularioComponent {
  readonly aberto = input.required<boolean>();
  readonly form = input.required<FormGroup<LocalOfertaForm>>();
  readonly modo = input.required<'criar' | 'editar'>();
  readonly titulo = input.required<string>();
  readonly erro = input.required<string | null>();
  readonly erroDoEndereco = input.required<string | null>();
  readonly salvando = input.required<boolean>();
  readonly gravando = input.required<boolean>();
  readonly campi = input.required<readonly CampusDto[]>();
  readonly leituraDosCampi = input.required<CatalogoAcompanhado>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();
  protected readonly rotuloDoBotao = computed(() => {
    if (this.salvando()) return 'Salvando...';
    return this.modo() === 'criar' ? 'Criar local' : 'Salvar local';
  });
  protected readonly tipos = carregarVocabulario('tipos-local-oferta');
  private readonly endereco = viewChild(EnderecoGeoComponent);
  private readonly foco = acompanharFocoDoEnvio({
    salvando: this.salvando,
    aberto: this.aberto,
    focarEndereco: () => this.endereco()?.focarErro(),
  });

  protected erroDoCampo(nome: keyof LocalOfertaForm): string | null {
    return mensagemDeErroDoControle(this.form().controls[nome]);
  }

  protected aoEnviar(): void {
    if (this.salvando()) return;
    this.salvar.emit();
    if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }
}
