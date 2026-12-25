import { computed } from '@angular/core';
import type { ConsultaDosConvocados, ResumoDosConvocadosDto } from '@uniplus/shared-data/selecao';

import {
  filtrosEmUso,
  opcaoDaModalidade,
  type CampoDeFiltro,
  type FiltroEmUso,
} from '../lista-de-convocados/campos-de-filtro';
import { FiltrosComBusca } from '../lista-de-convocados/filtros-com-busca';

export type CampoDosConvocados = 'tipoDeDeficiencia' | 'modalidade';

/** A busca e os filtros dos convocados de uma chamada. */
export class FiltrosDosConvocados extends FiltrosComBusca<CampoDosConvocados> {
  /** O corpo da consulta, só com o que foi preenchido. */
  readonly consulta = computed<ConsultaDosConvocados>(() => {
    const busca = this.busca();
    const tipoDeDeficiencia = this.valor('tipoDeDeficiencia');
    const modalidade = this.valor('modalidade');
    return {
      ...(busca && { busca }),
      ...(tipoDeDeficiencia && { tipoDeDeficiencia }),
      ...(modalidade && { modalidade }),
    };
  });
}

type Campo = CampoDeFiltro<CampoDosConvocados>;

/**
 * As deficiências a escolher: as que há na chamada e, mesmo sem ninguém, a que já está escolhida,
 * para a pessoa poder retirá-la.
 */
export function deficienciasAEscolher(
  resumo: ResumoDosConvocadosDto | null,
  escolhida: string | null,
): ResumoDosConvocadosDto['totaisPorDeficiencia'] {
  return (resumo?.totaisPorDeficiencia ?? []).filter(
    ({ codigo, quantidade }) => quantidade > 0 || codigo === escolhida,
  );
}

/** A deficiência se escolhe nos totais, fora da barra de filtros. */
function daDeficiencia(resumo: ResumoDosConvocadosDto | null): Campo {
  const opcoes = (resumo?.totaisPorDeficiencia ?? []).map(({ codigo, nome }) => ({
    value: codigo,
    label: nome,
  }));
  return { campo: 'tipoDeDeficiencia', rotulo: 'Deficiência', todos: 'Todas', opcoes };
}

function daModalidade(resumo: ResumoDosConvocadosDto | null): Campo {
  const opcoes = (resumo?.modalidades ?? []).map(opcaoDaModalidade);
  return { campo: 'modalidade', rotulo: 'Modalidade', todos: 'Todas', opcoes };
}

export function camposDaBarra(resumo: ResumoDosConvocadosDto | null): readonly Campo[] {
  return [daModalidade(resumo)].filter((campo) => campo.opcoes.length > 0);
}

export function filtrosEmUsoDosConvocados(
  filtros: FiltrosDosConvocados,
  resumo: ResumoDosConvocadosDto | null,
): readonly FiltroEmUso<CampoDosConvocados>[] {
  return filtrosEmUso(filtros, [daDeficiencia(resumo), daModalidade(resumo)]);
}
