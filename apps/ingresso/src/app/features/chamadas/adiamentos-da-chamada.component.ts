import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AdiamentoDaChamadaDto } from '@uniplus/shared-data/ingresso';
import { formatarDataBr } from '@uniplus/shared-utils';

/** Histórico dos adiamentos do fim do envio. */
@Component({
  selector: 'ing-adiamentos-da-chamada',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="ing-adiamentos-titulo">
      <h2 id="ing-adiamentos-titulo">Adiamentos do fim do envio</h2>
      @if (adiamentos().length === 0) {
        <p>O fim do envio não foi adiado.</p>
      } @else {
        <div class="table-responsive">
          <table aria-labelledby="ing-adiamentos-titulo">
            <thead>
              <tr>
                <th scope="col">Fim anterior</th>
                <th scope="col">Fim novo</th>
                <th scope="col">Adiado em</th>
                <th scope="col">Motivo</th>
              </tr>
            </thead>
            <tbody>
              @for (adiamento of adiamentos(); track adiamento.adiadoEm) {
                <tr>
                  <td data-label="Fim anterior">{{ instante(adiamento.fimAnterior) }}</td>
                  <td data-label="Fim novo">{{ instante(adiamento.fimNovo) }}</td>
                  <td data-label="Adiado em">{{ instante(adiamento.adiadoEm) }}</td>
                  <td data-label="Motivo">{{ adiamento.motivo }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class AdiamentosDaChamadaComponent {
  readonly adiamentos = input.required<readonly AdiamentoDaChamadaDto[]>();
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');
}
