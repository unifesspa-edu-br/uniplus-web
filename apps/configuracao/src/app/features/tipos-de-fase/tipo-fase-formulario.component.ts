import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  acompanharLeitura,
  AlertComponent,
  type CatalogoAcompanhado,
  DrawerComponent,
  FalhaDeLeituraDoCampoComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { carregarVocabulario } from '../../shared/vocabulario-de-configuracao';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import { FaseForm } from './tipo-fase-form';

@Component({
  selector: 'cfg-tipo-fase-formulario',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    SpinnerComponent,
    FalhaDeLeituraDoCampoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipo-fase-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class TipoFaseFormularioComponent {
  readonly aberto = model.required<boolean>();
  readonly form = input.required<FormGroup<FaseForm>>();
  readonly salvando = input.required<boolean>();
  readonly erro = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly leituraDasUnidades = input.required<CatalogoAcompanhado>();
  readonly unidadesParaEscolha =
    input.required<readonly { id: string; rotulo: string; removida: boolean }[]>();
  readonly showGrupoAgrupa = input.required<boolean>();
  readonly ehFaseDeIsencao = input.required<boolean>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();
  protected readonly origensData = carregarVocabulario('origens-data-fase');
  protected readonly leituraDasOrigens = acompanharLeitura({
    assunto: 'origens da data',
    falha: this.origensData.erro,
    pendente: this.origensData.carregando,
    recarregar: this.origensData.recarregar,
    destino: () => document.getElementById('cfg-fase-origem-data'),
  });
  protected erroDoCampo(nome: keyof FaseForm): string | null {
    return mensagemDeErroDoControle(this.form().controls[nome]);
  }
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });

  protected origemDisponivel(): boolean {
    const opcoes = this.origensData.opcoes();
    const selecionada = this.form().controls.origemData.value;
    return (
      !this.origensData.carregando() &&
      !this.origensData.falhou() &&
      opcoes.length > 0 &&
      (selecionada === null || opcoes.some((origem) => origem.codigo === selecionada))
    );
  }

  protected aoEnviar(): void {
    if (this.salvando() || !this.origemDisponivel()) return;
    this.salvar.emit();
    if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }
}
