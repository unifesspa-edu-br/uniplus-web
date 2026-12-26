import type { ChamadaDaAgendaDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

export interface LinhaDaSessao {
  readonly sessao: SessaoAgendadaDto;
  readonly periodo: string;
  readonly chamada: number | string;
}

export function linhaDaSessao(
  sessao: SessaoAgendadaDto,
  chamadas: readonly ChamadaDaAgendaDto[],
): LinhaDaSessao {
  const chamada = chamadas.find(({ id }) => id === sessao.chamadaId);
  return {
    sessao,
    periodo: periodoDaSessao(sessao.inicio, sessao.termino),
    chamada: chamada?.numero ?? 'Não informada',
  };
}

/** Início e término no fuso de Belém; o dia só se repete quando a sessão passa da meia-noite. */
export function periodoDaSessao(inicio: string, termino: string): string {
  const dia = formatarDataBr(inicio);
  if (dia === formatarDataBr(termino)) {
    return `${dia}, das ${formatarDataBr(inicio, 'hora')} às ${formatarDataBr(termino, 'hora')}`;
  }
  return `de ${formatarDataBr(inicio, 'datetime')} até ${formatarDataBr(termino, 'datetime')}`;
}
