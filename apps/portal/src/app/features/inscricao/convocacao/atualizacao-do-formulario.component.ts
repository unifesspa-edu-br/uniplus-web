import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import {
  ConferenciaDaGravacaoComponent,
  FalhaDeLeituraComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ReleituraDaConvocacao } from './releitura-da-convocacao';

/**
 * A versão nova do formulário, lida depois de cada envio dele e de cada mudança nos documentos: o que a
 * página diz quando a leitura falha ou demora, e como a pessoa a pede de novo.
 */
@Component({
  selector: 'ptl-atualizacao-do-formulario',
  standalone: true,
  imports: [ConferenciaDaGravacaoComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-falha-de-leitura titulo="Não foi possível atualizar o formulário" [leitura]="leitura" />
    <ui-conferencia-da-gravacao
      [conferindo]="releitura.conferindo()"
      [destino]="destino"
      (conferirDeNovo)="releitura.conferirDeNovo()"
    />
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class AtualizacaoDoFormularioComponent {
  /** A convocação lida: outra convocação recomeça a nova tentativa. */
  readonly registro = input<string | null>(null);
  protected readonly releitura = inject(ReleituraDaConvocacao);
  /** O primeiro botão de gravar, que a leitura libera; sem ele, o título da página. */
  protected readonly destino = () =>
    document.querySelector<HTMLElement>('ptl-acoes-da-inscricao .inscricao-acoes button') ??
    document.querySelector<HTMLElement>('h1');
  protected readonly leitura = acompanharLeitura({
    falha: this.releitura.falha,
    pendente: this.releitura.relendo,
    recarregar: () => this.releitura.reler(),
    registro: this.registro,
    destino: this.destino,
  });
}
