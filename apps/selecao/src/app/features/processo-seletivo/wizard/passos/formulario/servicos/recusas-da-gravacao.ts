import type { CorpoEnviado } from '../../../shared/gravacao/resultado-da-gravacao';
import { separarCausas, STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';
import { distribuirRecusas } from '@uniplus/shared-inscricao/formulario';
import { resolverDestinosDoFormulario } from './destinos-do-formulario-recusado';
import { resumoDoFormularioRecusado } from './resumo-do-formulario-recusado';
import type { FormularioParaEnviar } from './gravacao-dos-formularios.service';

export function distribuirRecusasDaGravacao(
  formulario: FormularioParaEnviar,
  problem: ProblemDetails,
  corpo: CorpoEnviado | undefined,
) {
  const causas = separarCausas(
    problem.status === STATUS_HTTP.RECUSA_DE_NEGOCIO ? problem.errors : undefined,
  );
  if (problem.status >= 500 || !problem.errors?.length) return null;
  const resolver = resolverDestinosDoFormulario(corpo);
  const recusas = distribuirRecusas(causas.deCampo, corpo ?? {}, resolver);
  return { recusas, mensagens: resumoDoFormularioRecusado(formulario, problem, resolver) };
}
