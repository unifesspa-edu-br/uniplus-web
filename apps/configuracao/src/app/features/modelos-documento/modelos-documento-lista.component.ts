import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import {
  FalhaDeLeituraComponent,
  PagerComponent,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';

@Component({
  selector: 'cfg-modelos-documento-lista',
  imports: [RouterLink, PagerComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modelos-documento-lista.component.html',
})
export class ModelosDocumentoListaComponent {
  readonly modelos = input.required<readonly ModeloDeDocumentoDto[]>();
  readonly carregando = input.required<boolean>();
  readonly leitura = input.required<LeituraAcompanhada>();
  readonly temFiltro = input.required<boolean>();
  readonly temAnterior = input.required<boolean>();
  readonly temProximo = input.required<boolean>();
  readonly anterior = output<void>();
  readonly proximo = output<void>();
  protected formatos(modelo: ModeloDeDocumentoDto): string {
    return modelo.arquivos.map((arquivo) => arquivo.formato.rotulo).join(', ') || '—';
  }
}
