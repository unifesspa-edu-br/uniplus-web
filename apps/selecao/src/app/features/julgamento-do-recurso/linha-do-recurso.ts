import type { JulgamentoDeRecursoDaBancaDto } from '@uniplus/shared-data/selecao';

export function linhaDoRecurso(recurso: JulgamentoDeRecursoDaBancaDto) {
  return {
    id: recurso.id,
    numero: recurso.numeroInscricao,
    nome: recurso.nome,
    analise: recurso.analiseContestada.nome,
    situacao: recurso.situacao.rotulo,
    decididoPorUmaPessoa: recurso.decididoPorUmaPessoa,
    atribuicao: recurso.atribuicao?.situacao.rotulo ?? '—',
    prazo: recurso.fimDoPrazoDeRecurso,
  };
}
