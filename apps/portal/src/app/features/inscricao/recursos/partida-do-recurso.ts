import type {
  DecisaoContestadaDto,
  FormularioApresentadoDoProcessoDto,
  RecursoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
import {
  type MunicipiosGravados,
  type SimulacaoDoFormulario,
  separarMunicipiosGravados,
} from '@uniplus/shared-inscricao/formulario';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import { termosAceitosNoFormulario } from '../corpo-do-formulario';
import { type PreenchimentoDoRecurso, corpoDoRecurso } from './corpo-do-recurso';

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

/** O que está na tela difere da partida: há o que a pessoa perderia ao sair sem enviar. */
export function mudouDesdeAPartida(
  { formulario, inicial, termosAceitos, decisoesMarcadas }: PartidaDoRecurso,
  naTela: PreenchimentoDoRecurso,
): boolean {
  const partida = { simulacao: inicial, termosAceitos, decisoesMarcadas };
  return !conteudoIgualSemOrdemDeChaves(
    conteudoComparavel(formulario, partida),
    conteudoComparavel(formulario, naTela),
  );
}

/** Os aceites vão em ordem fixa: tirar e devolver a marca de um termo não é mudança. */
function conteudoComparavel(
  formulario: FormularioApresentadoDoProcessoDto,
  preenchimento: PreenchimentoDoRecurso,
): RecursoRequest {
  const termosAceitos = [...preenchimento.termosAceitos].sort();
  return corpoDoRecurso(
    formulario,
    { ...preenchimento, termosAceitos },
    preenchimento.decisoesMarcadas,
  );
}

type RespostasGravadas = Parameters<typeof separarMunicipiosGravados>[1];

function respostasGravadas(recurso: RecursoDto | null): RespostasGravadas {
  return {
    respostas: (recurso?.respostas ?? {}) as RespostasGravadas['respostas'],
    grupos: (recurso?.grupos ?? {}) as RespostasGravadas['grupos'],
  };
}
