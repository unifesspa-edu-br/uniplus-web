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

export interface PartidaDoRecurso {
  readonly formulario: FormularioApresentadoDoProcessoDto;
  readonly inicial: SimulacaoDoFormulario;
  readonly termosAceitos: readonly string[];
  readonly municipiosGravados: MunicipiosGravados;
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
    termosAceitos: termosAceitos(formulario.codigo, recurso),
    municipiosGravados: separadas.gravados,
    municipiosSemNome: separadas.semNome,
    decisoesMarcadas,
  };
}

function termosAceitos(codigo: string, recurso: RecursoDto | null): string[] {
  return (recurso?.aceites ?? [])
    .filter((aceite) => aceite.formularioCodigo === codigo)
    .map((aceite) => aceite.codigo);
}

type RespostasGravadas = Parameters<typeof separarMunicipiosGravados>[1];

function respostasGravadas(recurso: RecursoDto | null): RespostasGravadas {
  return {
    respostas: (recurso?.respostas ?? {}) as RespostasGravadas['respostas'],
    grupos: (recurso?.grupos ?? {}) as RespostasGravadas['grupos'],
  };
}
