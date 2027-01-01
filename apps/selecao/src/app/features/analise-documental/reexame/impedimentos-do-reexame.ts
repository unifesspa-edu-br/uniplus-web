import type { ReexameAbertoDto } from '@uniplus/shared-data/selecao';

import { DOCUMENTO_SEM_ACESSO, mensagemDoImpedimento } from '../parecer/impedimentos-do-registro';
import type { DocumentoDoReexame } from './documento-do-reexame';

const SEM_PERMISSAO_AGORA = 'Não é possível concluir este reexame agora.';

/** Por que o reexame não pode ser concluído agora; quem pode reexaminar é a API que diz. */
export function impedimentosDoReexame(
  { podeConcluir, impedimentos }: ReexameAbertoDto,
  pendentes: readonly DocumentoDoReexame[],
): readonly string[] {
  const daApi = impedimentos.map((impedimento) => mensagemDoImpedimento(impedimento, pendentes));
  if (podeConcluir !== true && daApi.length > 0) return daApi;
  if (podeConcluir === false) return [SEM_PERMISSAO_AGORA];
  return pendentes.some((documento) => documento.semAcesso) ? [DOCUMENTO_SEM_ACESSO] : [];
}
