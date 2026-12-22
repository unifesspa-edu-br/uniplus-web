import type {
  DecisaoContestadaDto,
  FormularioApresentadoDoProcessoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { aceitesDosTermos, ocorrenciasDosGrupos } from '../corpo-do-formulario';

/** O que a pessoa tem na tela no clique de enviar. */
export interface PreenchimentoDoRecurso {
  readonly simulacao: SimulacaoDoFormulario;
  readonly termosAceitos: readonly string[];
  readonly decisoesMarcadas: readonly DecisaoContestadaDto[];
}

/**
 * O corpo da apresentação e da alteração. Cada envio substitui o recurso por inteiro: a resposta apagada
 * na tela só não vai, sem o nulo que a inscrição manda para apagar a gravada.
 */
export function corpoDoRecurso(
  formulario: FormularioApresentadoDoProcessoDto,
  { simulacao, termosAceitos }: Pick<PreenchimentoDoRecurso, 'simulacao' | 'termosAceitos'>,
  decisoes: readonly DecisaoContestadaDto[],
): RecursoRequest {
  return {
    decisoes,
    respostas: simulacao.respostas ?? {},
    grupos: ocorrenciasDosGrupos(simulacao),
    aceites: aceitesDosTermos(new Map([[formulario.codigo, termosAceitos]]), [formulario]),
  };
}
