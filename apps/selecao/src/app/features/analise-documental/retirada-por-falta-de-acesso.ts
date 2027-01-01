import { STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';

import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { INSCRITO } from '../../acesso/textos-da-recusa';
import type { RetiradaDoCadastro } from './cadastro/cadastro-retirado.component';

/** Os textos com que cada tela explica a falta de acesso ao que ela mostra. */
export interface TextosDaFaltaDeAcesso {
  readonly acessoTerminou: string;
  readonly saiuDaTela: string;
  readonly naoDisponivel: string;
  readonly semAcesso: string;
  readonly volte: string;
}

export interface RetiradaPorFaltaDeAcesso {
  readonly tituloDaSaida: (problema: ProblemDetails) => string;
  readonly retiradaPorFaltaDeAcesso: (
    problema: ProblemDetails | null,
    titulo?: string,
  ) => RetiradaDoCadastro | null;
}

/** Monta as funções de retirada por falta de acesso com os textos de cada tela. */
export function criarRetiradaPorFaltaDeAcesso(
  textos: TextosDaFaltaDeAcesso,
): RetiradaPorFaltaDeAcesso {
  const tituloDaSaida = (problema: ProblemDetails): string =>
    problema.status === STATUS_HTTP.SEM_PERMISSAO ? textos.acessoTerminou : textos.saiuDaTela;
  const retiradaPorFaltaDeAcesso = (
    problema: ProblemDetails | null,
    titulo?: string,
  ): RetiradaDoCadastro | null => {
    if (!ehRecusaDeAcesso(problema)) return null;
    return { titulo: titulo ?? tituloDaSaida(problema), mensagens: [explicacao(problema, textos)] };
  };
  return { tituloDaSaida, retiradaPorFaltaDeAcesso };
}

function explicacao(problema: ProblemDetails, textos: TextosDaFaltaDeAcesso): string {
  if (ehImpedimentoPorInscricao(problema)) return INSCRITO;
  const naoEncontrado = problema.status === STATUS_HTTP.NAO_ENCONTRADO;
  return naoEncontrado ? `${textos.naoDisponivel} ${textos.volte}` : textos.semAcesso;
}
