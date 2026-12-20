import { ChangeDetectionStrategy, Component, inject, Injector, input, output } from '@angular/core';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';
import { focarAposRenderizarSeSemFoco } from '../foco-apos-renderizar';
import { rotuloDoBotao } from './ordem-de-ocupacao';

type Sentido = 'subir' | 'descer';

@Component({
  selector: 'sel-ordem-de-ocupacao',
  standalone: true,
  imports: [RecusaDoCampoComponent],
  templateUrl: './ordem-de-ocupacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdemDeOcupacaoComponent {
  private readonly injector = inject(Injector);
  readonly ordem = input<readonly string[]>([]);
  readonly editavel = input(false);
  readonly rotulos = input<Readonly<Record<string, string>>>({});
  readonly recusas = input<Readonly<Record<number, string>>>({});
  readonly detalhesDasRecusas = input<Readonly<Record<number, readonly RecusaDoCampo[]>>>({});
  readonly recusasDoBloco = input<readonly RecusaDoCampo[]>([]);
  readonly mover = output<{ codigo: string; sentido: Sentido }>();
  readonly posicionar = output<{ codigo: string; posicao: number }>();
  readonly rotuloDoBotao = rotuloDoBotao;

  id(codigo: string, parte: string): string {
    return `ocupacao-${encodeURIComponent(codigo)}-${parte}`;
  }

  deslocar(codigo: string, sentido: Sentido, indice: number): void {
    if (
      (sentido === 'subir' && indice === 0) ||
      (sentido === 'descer' && indice === this.ordem().length - 1)
    )
      return;
    this.mover.emit({ codigo, sentido });
    focarAposRenderizarSeSemFoco(this.injector, this.id(codigo, sentido));
  }

  confirmar(codigo: string, campo: HTMLInputElement): void {
    if (campo.value !== '' && campo.validity.valid)
      this.posicionar.emit({ codigo, posicao: campo.valueAsNumber });
  }
}
