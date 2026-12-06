import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import {
  CARREGANDO_TIPOS,
  TITULO_FALHA_TIPOS,
  TiposParaModelosService,
} from './tipos-para-modelos.service';

@Component({
  selector: 'cfg-modelo-documento-leitura-dos-tipos',
  imports: [FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status">
      @if (tipos.carregando()) {
        {{ carregando }}
      }
    </p>
    <ui-falha-de-leitura [titulo]="titulo" [leitura]="tipos.leitura" />
  `,
})
export class ModeloDocumentoLeituraDosTiposComponent {
  protected readonly tipos = inject(TiposParaModelosService);
  protected readonly carregando = CARREGANDO_TIPOS;
  protected readonly titulo = TITULO_FALHA_TIPOS;
}
