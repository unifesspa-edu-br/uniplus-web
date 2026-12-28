import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { textoDoVotoDaPresidencia } from '../../comum-das-bancas/voto-da-presidencia';

export function mensagemDaRecusa(
  recusa: RecusaDoComando | null,
  alternativa: string,
  operacao?: string,
): string {
  if (recusa?.incerta) return 'Não foi possível confirmar o registro. Tente novamente.';
  const problema = recusa?.problema;
  if (operacao === 'encerramento') {
    const mensagem = textoDoVotoDaPresidencia(problema?.code);
    if (mensagem) return mensagem;
  }
  return mensagemDoProblema(problema, alternativa);
}

function mensagemDoProblema(
  problema: RecusaDoComando['problema'] | undefined,
  alternativa: string,
): string {
  return problema?.detail || problema?.title || alternativa;
}
