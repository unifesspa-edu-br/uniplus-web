import type { DesignacaoEmExercicioNaBancaDto } from '@uniplus/shared-data/selecao';

import { quantidadeDeCadastros } from './regras-para-assumir';

export interface OpcaoDeDestino {
  readonly value: string;
  readonly label: string;
  /** Como o aviso de sucesso cita a pessoa, com a mesma numeração da escolha. */
  readonly paraQuem: string;
}

function nomeNaLista(pessoa: DesignacaoEmExercicioNaBancaDto): string {
  return pessoa.nome?.trim() || 'Pessoa sem nome informado';
}

function mesmoNome(a: DesignacaoEmExercicioNaBancaDto, b: DesignacaoEmExercicioNaBancaDto) {
  return nomeNaLista(a).localeCompare(nomeNaLista(b), 'pt-BR', { sensitivity: 'base' }) === 0;
}

function carga(quantidade: number, emAndamento: string): string {
  const quantos = quantidade === 0 ? 'nenhum cadastro' : quantidadeDeCadastros(quantidade);
  return `${quantos} ${emAndamento}`;
}

/** Quem tem o mesmo nome ganha a ordem entre os homônimos, para as opções não ficarem iguais. */
function ordemEntreHomonimas(
  pessoa: DesignacaoEmExercicioNaBancaDto,
  todas: readonly DesignacaoEmExercicioNaBancaDto[],
): string {
  const homonimas = todas.filter((outra) => mesmoNome(outra, pessoa));
  if (homonimas.length === 1) return '';
  return ` (${homonimas.indexOf(pessoa) + 1} de ${homonimas.length})`;
}

function opcao(
  pessoa: DesignacaoEmExercicioNaBancaDto,
  todas: readonly DesignacaoEmExercicioNaBancaDto[],
  emAndamento: string,
): OpcaoDeDestino {
  const ordem = ordemEntreHomonimas(pessoa, todas);
  const nome = pessoa.nome?.trim();
  return {
    value: pessoa.designacaoId,
    label: `${nomeNaLista(pessoa)}${ordem} — ${carga(pessoa.emAnalise, emAndamento)}`,
    paraQuem: nome ? `a ${nome}${ordem}` : `à pessoa sem nome informado${ordem}`,
  };
}

/** Em ordem de nome, e de designação entre homônimos, para a numeração não mudar a cada leitura. */
export function opcoesDeDestino(
  pessoas: readonly DesignacaoEmExercicioNaBancaDto[],
  emAndamento: string,
): readonly OpcaoDeDestino[] {
  const ordenadas = [...pessoas].sort(
    (a, b) =>
      nomeNaLista(a).localeCompare(nomeNaLista(b), 'pt-BR') ||
      a.designacaoId.localeCompare(b.designacaoId),
  );
  return ordenadas.map((pessoa) => opcao(pessoa, ordenadas, emAndamento));
}
