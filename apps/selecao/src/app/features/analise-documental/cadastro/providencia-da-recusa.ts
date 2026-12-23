import type { ProblemDetails } from '@uniplus/shared-core/http';

/**
 * O que fazer com o cadastro em tela depois de uma recusa: tirar os dados, porque ele não é mais
 * da pessoa ou já não se altera; ler de novo, porque mudou; ou nada, porque o problema é o
 * preenchido.
 */
export type ProvidenciaDaRecusa = 'retirar' | 'reler' | 'nenhuma';

export const CODIGO_DE_PRAZO_ENCERRADO = 'uniplus.selecao.pre_analise.prazo_encerrado';

const CODIGOS_QUE_RETIRAM = [
  'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  'uniplus.selecao.avaliacao.resultado_publicado',
];

export function providenciaDaRecusa(problema: ProblemDetails): ProvidenciaDaRecusa {
  const codigos = [problema.code, ...(problema.errors ?? []).map((causa) => causa.code)];
  const semAcesso = problema.status === 403 || problema.status === 404;
  if (semAcesso || codigos.some((codigo) => CODIGOS_QUE_RETIRAM.includes(codigo))) return 'retirar';
  return mudouNoServidor(problema.status, codigos) ? 'reler' : 'nenhuma';
}

function mudouNoServidor(status: number, codigos: readonly string[]): boolean {
  if ([409, 412, 428].includes(status)) return true;
  return codigos.some(
    (codigo) => codigo === CODIGO_DE_PRAZO_ENCERRADO || codigo.endsWith('precondicao_malformada'),
  );
}
