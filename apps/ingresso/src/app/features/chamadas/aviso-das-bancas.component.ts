import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AnaliseSemBanca, AvisosSobreAsBancas } from '@uniplus/shared-data/ingresso';
import { AlertComponent } from '@uniplus/shared-ui/components';

/**
 * As análises que a chamada terá sem banca. Sem o campo, ou com as listas vazias, nada aparece: a
 * ausência não diz que as bancas estão prontas.
 */
@Component({
  selector: 'ing-aviso-das-bancas',
  standalone: true,
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-das-bancas.component.html',
})
export class AvisoDasBancasComponent {
  /** A API manda o campo nulo quando não tem aviso a dar. */
  readonly avisos = input<AvisosSobreAsBancas | null | undefined>();
  readonly nomesDasEtapas = input<ReadonlyMap<string, string>>(new Map());

  protected readonly grupos = computed(() =>
    [
      {
        titulo: 'Sem banca prevista no edital para alguma modalidade convocada',
        analises: this.nomear(this.avisos()?.analisesSemBancaPrevista),
      },
      {
        titulo: 'Sem banca confirmada e completa',
        analises: this.nomear(this.avisos()?.analisesSemBancaPronta),
      },
    ].filter((grupo) => grupo.analises.length > 0),
  );

  private nomear(analises: readonly AnaliseSemBanca[] = []): readonly string[] {
    return analises.map(({ etapaId, rotulo }) => {
      const etapa = this.nomesDasEtapas().get(etapaId ?? '');
      return etapa ? `${rotulo}, na etapa ${etapa}` : rotulo;
    });
  }
}
