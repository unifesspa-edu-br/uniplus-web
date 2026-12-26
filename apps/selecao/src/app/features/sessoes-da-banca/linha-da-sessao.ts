import type { ChamadaDaAgendaDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { descricaoDaPessoa } from './identificacao-da-pessoa';

export interface LinhaDaSessao {
  readonly sessao: SessaoAgendadaDto;
  readonly periodo: string;
  /** Como a sessão é citada no nome dos controles dela. */
  readonly nome: string;
  readonly chamada: number | string;
}

export function numeroDaChamada(
  chamadaId: string,
  chamadas: readonly ChamadaDaAgendaDto[],
): number | string {
  return chamadas.find(({ id }) => id === chamadaId)?.numero ?? 'Não informada';
}

export function linhaDaSessao(
  sessao: SessaoAgendadaDto,
  chamadas: readonly ChamadaDaAgendaDto[],
): LinhaDaSessao {
  const periodo = periodoDaSessao(sessao.inicio, sessao.termino);
  return {
    sessao,
    periodo,
    nome: nomeDaSessao(periodo, sessao),
    chamada: numeroDaChamada(sessao.chamadaId, chamadas),
  };
}

/** A sessão de uma só pessoa é citada também por ela, que o horário sozinho não a distingue. */
function nomeDaSessao(periodo: string, { participantes }: SessaoAgendadaDto): string {
  const [unica, ...demais] = participantes;
  const pessoa = unica && demais.length === 0 ? `, ${descricaoDaPessoa(unica)}` : '';
  return `sessão de ${periodo}${pessoa}`;
}

/** Início e término no fuso de Belém; o dia só se repete quando a sessão passa da meia-noite. */
export function periodoDaSessao(inicio: string, termino: string): string {
  const dia = formatarDataBr(inicio);
  if (dia === formatarDataBr(termino)) {
    return `${dia}, das ${formatarDataBr(inicio, 'hora')} às ${formatarDataBr(termino, 'hora')}`;
  }
  return `de ${formatarDataBr(inicio, 'datetime')} até ${formatarDataBr(termino, 'datetime')}`;
}
