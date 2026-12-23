import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SituacaoDaImportacaoDasNotasDto } from '@uniplus/shared-data/selecao';
import {
  CONSULTA_DO_INEP_INCOMPLETA,
  ORIENTACAO_DO_IMPEDIMENTO,
  TEXTOS,
  orientacaoDasPartesQueFaltam,
} from './textos-do-fim-da-importacao';

/** O que impede a confirmação e, separado, o que pode impedir o cálculo depois dela. */
@Component({
  selector: 'sel-impedimentos-e-avisos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './impedimentos-e-avisos.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class ImpedimentosEAvisosComponent {
  readonly situacao = input.required<SituacaoDaImportacaoDasNotasDto>();
  protected readonly TEXTOS = TEXTOS;

  protected readonly impedimentos = computed(() =>
    this.situacao().impedimentos.map((causa) => ({
      ...causa,
      orientacao: this.orientacao(causa.codigo),
    })),
  );

  private orientacao(codigo: string): string | undefined {
    if (codigo !== CONSULTA_DO_INEP_INCOMPLETA) return ORIENTACAO_DO_IMPEDIMENTO[codigo];
    const incompletas = this.situacao().resumo.edicoes.filter(
      (item) => item.consultaCompleta === false,
    );
    return orientacaoDasPartesQueFaltam(incompletas.map((item) => item.edicao));
  }
}
