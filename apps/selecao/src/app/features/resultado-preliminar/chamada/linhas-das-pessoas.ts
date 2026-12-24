import type { AnaliseDaPessoa, PessoaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';

export interface MotivoNaLinha {
  readonly descricao: string;
  /** Nulo quando o motivo não aponta item do edital. */
  readonly itensDoEdital: string | null;
}

export interface AnaliseNaLinha {
  readonly assunto: string;
  readonly situacao: string;
  readonly motivos: readonly MotivoNaLinha[];
}

export interface LinhaDaPessoa {
  readonly numeroInscricao: string | null;
  readonly participacao: string | null;
  /** Nulo quando a API não manda as análises, o que não é o mesmo que não haver análise. */
  readonly analises: readonly AnaliseNaLinha[] | null;
}

/** O número da inscrição só vem para quem pode vê-lo. */
export function temNumeroDeInscricao(pessoas: readonly PessoaDoResultadoPreliminar[]): boolean {
  return pessoas.some((pessoa) => (pessoa.numeroInscricao ?? null) !== null);
}

export function temParticipacao(pessoas: readonly PessoaDoResultadoPreliminar[]): boolean {
  return pessoas.some((pessoa) => (pessoa.participacao ?? null) !== null);
}

export function temAnalises(pessoas: readonly PessoaDoResultadoPreliminar[]): boolean {
  return pessoas.some((pessoa) => (pessoa.analises ?? null) !== null);
}

function itensDoEdital(itens: readonly string[]): string | null {
  if (itens.length === 0) return null;
  return `${itens.length === 1 ? 'Item' : 'Itens'} do edital: ${itens.join(', ')}`;
}

function analiseNaLinha({ assunto, situacao, motivos }: AnaliseDaPessoa): AnaliseNaLinha {
  return {
    assunto: assunto.rotulo,
    situacao: situacao.rotulo,
    motivos: motivos.map((motivo) => ({
      descricao: motivo.descricao,
      itensDoEdital: itensDoEdital(motivo.itensDoEdital),
    })),
  };
}

export function linhaDaPessoa(pessoa: PessoaDoResultadoPreliminar): LinhaDaPessoa {
  return {
    numeroInscricao: pessoa.numeroInscricao ?? null,
    participacao: pessoa.participacao?.rotulo ?? null,
    analises: pessoa.analises?.map(analiseNaLinha) ?? null,
  };
}
