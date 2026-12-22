import type { BancaDeclarada } from '../../modelos/banca.models';
import { descricaoDaBanca } from '../deliberacao/descricao-da-regra';
import { descricaoDaSessao } from './descricao-da-sessao';

/** O que a consulta mostra de uma banca; o que ela não declara fica nulo ou vazio. */
export interface BancaLida {
  readonly descricao: string;
  readonly sessao: string | null;
  readonly limiteDeCadastrosPorAvaliador: string | null;
  /** Na ordem gravada. */
  readonly itensDeConferencia: readonly string[];
}

export function bancaLida(identificacao: string, banca: BancaDeclarada): BancaLida {
  const limite = banca.limiteDeCadastrosPorAvaliador;
  return {
    descricao: `${identificacao} — ${descricaoDaBanca(banca)}`,
    sessao: descricaoDaSessao(banca.formaDaSessao) ?? null,
    limiteDeCadastrosPorAvaliador: limite == null ? null : String(limite),
    itensDeConferencia: banca.itensDeConferencia?.flatMap((item) => item.texto ?? []) ?? [],
  };
}
