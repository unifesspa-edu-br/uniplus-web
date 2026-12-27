import type {
  DecisaoContestadaDto,
  FormularioApresentadoDoProcessoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import { aceitesDosTermos, gruposDoCorpo } from '../formulario/corpo-da-inscricao';

export interface PreenchimentoDoRecurso {
  readonly simulacao: SimulacaoDoFormulario;
  readonly termosAceitos: readonly string[];
  readonly decisoesMarcadas: readonly DecisaoContestadaDto[];
}

export function corpoDoRecurso(
  formulario: FormularioApresentadoDoProcessoDto,
  { simulacao, termosAceitos }: Pick<PreenchimentoDoRecurso, 'simulacao' | 'termosAceitos'>,
  decisoes: readonly DecisaoContestadaDto[],
): RecursoRequest {
  return {
    decisoes,
    respostas: simulacao.respostas ?? {},
    grupos: gruposDoCorpo({}, simulacao),
    aceites: aceitesDosTermos(new Map([[formulario.codigo, termosAceitos]]), [formulario]),
  };
}
