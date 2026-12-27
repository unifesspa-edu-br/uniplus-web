import type { ProblemDetails } from '@uniplus/shared-core/http';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import { ARQUIVO_NAO_ENCONTRADO } from '../../comum-das-bancas/recusa-do-arquivo';
import type { RetiradaDoCadastro } from './cadastro-retirado.component';
import { retiradaPorFaltaDeAcesso } from './leitura-do-cadastro';

/** Perdido o acesso ao cadastro, os dados dele não ficam na tela; o arquivo ausente não conta. */
export function retiradaPeloArquivo(problema: ProblemDetails): RetiradaDoCadastro | null {
  if (problema.code === ARQUIVO_NAO_ENCONTRADO || ehRecusaSoDaAcao(problema)) return null;
  return retiradaPorFaltaDeAcesso(problema);
}
