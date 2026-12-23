import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

@Component({
  selector: 'sel-ordem-de-ocupacao',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  templateUrl: './ordem-de-ocupacao.component.html',
  styles: `
    /* O recuo comum das listas não comporta o marcador de dois algarismos, como o «10.». */
    .ordem {
      padding-inline-start: var(--space-7);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdemDeOcupacaoComponent {
  readonly ordem = input<readonly string[]>([]);
  readonly rotulos = input<Readonly<Record<string, string>>>({});
  readonly detalhesDasRecusas = input<Readonly<Record<number, readonly RecusaDoCampo[]>>>({});
  readonly ordensDasRecusas = input<Readonly<Record<number, readonly { ordem: number }[]>>>({});
  readonly recusasDoBloco = input<readonly RecusaDoCampo[]>([]);
  readonly ordemDaRecusaDoBloco = input<number | undefined>();
}
