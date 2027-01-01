import type { ProblemDetails } from '@uniplus/shared-core/http';
import { SituacaoDoReexameCodigo } from '@uniplus/shared-data/selecao';

import type { ResultadoDaAtualizacao } from '../../comum-das-bancas/atualizacao.component';
import type { RetiradaDoCadastro } from '../cadastro/cadastro-retirado.component';
import { criarRetiradaPorFaltaDeAcesso } from '../retirada-por-falta-de-acesso';

export const NAO_DECIDE_O_RECURSO = 'O reexame não decide o recurso.';
export const ATUALIZAR_REEXAME = 'Atualizar reexame';
export const TEXTOS_DA_ATUALIZACAO: Readonly<
  Record<Exclude<ResultadoDaAtualizacao, 'retirado'>, string>
> = {
  mudou: 'O reexame foi atualizado.',
  igual: 'Nada mudou no reexame.',
  falhou: 'Não foi possível atualizar. O que está em tela continua como antes.',
};

export const NAO_ABRIU = 'Não foi possível abrir este reexame';
export const REEXAME_SAIU = 'Este reexame saiu da tela';
export const ACESSO_TERMINOU = 'Seu acesso a este reexame terminou';
const NAO_DISPONIVEL = 'Este reexame não está disponível para você.';
const VOLTE = 'Volte aos cadastros da banca para continuar.';
const SEM_ACESSO = `Você não tem mais acesso a este reexame. ${VOLTE}`;

const CONJUNTO: Readonly<Record<SituacaoDoReexameCodigo, (documentos: string) => string>> = {
  [SituacaoDoReexameCodigo.PENDENTE]: () =>
    'O recurso ainda não segue para julgamento: falta concluir o reexame nesta banca.',
  [SituacaoDoReexameCodigo.AGUARDANDO_VERIFICACAO]: (documentos) =>
    `O recurso ainda não segue para julgamento. Aguardando a verificação de segurança: ${documentos}.`,
  [SituacaoDoReexameCodigo.CONCLUIDO]: () => 'O reexame desta banca está concluído.',
};

/** O que o conjunto de documentos do reexame diz enquanto o recurso não segue para julgamento. */
export function textoDaSituacaoDoConjunto(
  codigo: SituacaoDoReexameCodigo,
  documentosAguardando: readonly string[],
): string {
  const texto = CONJUNTO[codigo];
  return texto ? texto(documentosAguardando.join(', ')) : '';
}

const RETIRADA_DO_REEXAME = criarRetiradaPorFaltaDeAcesso({
  acessoTerminou: ACESSO_TERMINOU,
  saiuDaTela: REEXAME_SAIU,
  naoDisponivel: NAO_DISPONIVEL,
  semAcesso: SEM_ACESSO,
  volte: VOLTE,
});

/** A recusa que diz que a pessoa não pode ver o reexame; nulo nas demais. */
export function retiradaPorFaltaDeAcesso(
  problema: ProblemDetails | null,
  titulo?: string,
): RetiradaDoCadastro | null {
  return RETIRADA_DO_REEXAME.retiradaPorFaltaDeAcesso(problema, titulo);
}
