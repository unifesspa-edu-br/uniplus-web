import {
  type ProblemDetails,
  type RecusaDoComando,
  ehFalhaDoCliente,
  ehFalhaDoServidor,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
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
  return problema ? textoDoProblema(problema) : alternativa;
}

function textoDoProblema(problema: ProblemDetails): string {
  // Falta de resposta e falha do servidor seguem a regra única; abaixo de 500 o detalhe
  // da raiz é a explicação que sobra, porque a tela nem sempre mostra todas as causas.
  if (ehFalhaDoCliente(problema) || ehFalhaDoServidor(problema.status)) {
    return motivoDaRecusa(problema);
  }
  return problema.detail?.trim() || problema.title;
}
