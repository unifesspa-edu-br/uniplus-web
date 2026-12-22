import type {
  DecisaoContestadaDto,
  FormularioApresentadoDoProcessoDto,
  RecursoDto,
} from '@uniplus/shared-data/selecao';
import {
  type MunicipiosGravados,
  type SimulacaoDoFormulario,
  separarMunicipiosGravados,
} from '@uniplus/shared-inscricao/formulario';

import { termosAceitosNoFormulario } from '../corpo-do-formulario';

/** De onde o formulário do recurso parte: o que a API publica e, na alteração, a última versão. */
export interface PartidaDoRecurso {
  readonly formulario: FormularioApresentadoDoProcessoDto;
  readonly inicial: SimulacaoDoFormulario;
  readonly termosAceitos: readonly string[];
  readonly municipiosGravados: MunicipiosGravados;
  /** Os códigos de município que chegaram sem o nome. */
  readonly municipiosSemNome: readonly string[];
  readonly decisoesMarcadas: readonly DecisaoContestadaDto[];
}

export function partidaDoRecurso(
  formulario: FormularioApresentadoDoProcessoDto,
  recurso: RecursoDto | null,
  decisoesMarcadas: readonly DecisaoContestadaDto[],
): PartidaDoRecurso {
  const separadas = separarMunicipiosGravados(formulario.formulario, respostasGravadas(recurso));
  return {
    formulario,
    inicial: { respostas: separadas.respostas, grupos: separadas.grupos },
    termosAceitos: termosAceitosNoFormulario(formulario.codigo, recurso?.aceites ?? []),
    municipiosGravados: separadas.gravados,
    municipiosSemNome: separadas.semNome,
    decisoesMarcadas,
  };
}

type RespostasGravadas = Parameters<typeof separarMunicipiosGravados>[1];

function respostasGravadas(recurso: RecursoDto | null): RespostasGravadas {
  return {
    respostas: (recurso?.respostas ?? {}) as RespostasGravadas['respostas'],
    grupos: (recurso?.grupos ?? {}) as RespostasGravadas['grupos'],
  };
}
