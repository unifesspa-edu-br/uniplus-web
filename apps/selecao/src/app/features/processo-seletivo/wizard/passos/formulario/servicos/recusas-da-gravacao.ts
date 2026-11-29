import type { CorpoEnviado } from '../../../shared/gravacao/resultado-da-gravacao';
import { separarCausas, STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';
import { distribuirRecusas } from '@uniplus/shared-inscricao/formulario';

export function distribuirRecusasDaGravacao(
  nome: string,
  problem: ProblemDetails,
  corpo: CorpoEnviado | undefined,
) {
  const causas = separarCausas(
    problem.status === STATUS_HTTP.RECUSA_DE_NEGOCIO ? problem.errors : undefined,
  );
  if (causas.deCampo.length === 0 && causas.gerais.length === 0) return null;
  const recusas = distribuirRecusas(causas.deCampo, corpo ?? {});
  const mensagens = [...recusas.gerais, ...causas.gerais.map((causa) => causa.message)];
  const marcadas = `O formulário ${nome} foi recusado: veja os campos marcados na aba dele.`;
  return { recusas, mensagens: mensagens.length > 0 ? mensagens : [marcadas] };
}
