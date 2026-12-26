import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  CampoDeEtiquetasComponent,
  TextareaComponent,
  erroDoCampo,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { ParecerAberto, TAMANHO_MAXIMO_DO_ITEM, TAMANHO_MAXIMO_DO_TEXTO } from './parecer-aberto';
import { RECUSAS_DA_CLASSIFICACAO } from './recusas-da-classificacao';

export const ID_DOS_CAMPOS_INVALIDOS = 'campos-do-parecer-invalidos';

/** Itens do edital e texto complementar, que só o parecer desfavorável admite. */
@Component({
  selector: 'sel-campos-do-parecer',
  standalone: true,
  imports: [ReactiveFormsModule, CampoDeEtiquetasComponent, TextareaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campos-do-parecer.component.html',
})
export class CamposDoParecerComponent {
  protected readonly aberto = inject(ParecerAberto);
  private readonly conjunto = inject(ParecerEmConjunto);
  protected readonly maximoPorItem = TAMANHO_MAXIMO_DO_ITEM;
  protected readonly maximoDoTexto = TAMANHO_MAXIMO_DO_TEXTO;
  protected readonly idDosInvalidos = ID_DOS_CAMPOS_INVALIDOS;
  private readonly recusa = computed(() =>
    recusaVista(
      this.conjunto.recusa(),
      RECUSAS_DA_CLASSIFICACAO.campoDoCodigo,
      RECUSAS_DA_CLASSIFICACAO.tabela,
    ),
  );
  protected readonly erroDosItens = computed(() =>
    erroDoCampo(this.recusa(), 'itensDescumpridos', ''),
  );
  protected readonly erroDoTexto = computed(() =>
    erroDoCampo(this.recusa(), 'textoComplementar', ''),
  );
}
