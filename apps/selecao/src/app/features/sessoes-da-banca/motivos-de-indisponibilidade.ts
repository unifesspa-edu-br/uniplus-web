import {
  FormaDaSessaoCodigo,
  type ChamadaDaAgendaDto,
  type SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

import type { PessoaMarcada } from './marcacao-de-pessoas';

const UMA_POR_VIDEO =
  'Na videoconferência, cada sessão é de uma pessoa. Deixe só uma pessoa marcada.';

/** Por que não se agenda com quem está marcado; nulo quando se pode. */
export function motivoParaAgendar(
  pessoas: readonly PessoaMarcada[],
  chamadas: readonly ChamadaDaAgendaDto[] | undefined,
): string | null {
  if (pessoas.length === 0) return 'Marque quem vai participar da sessão.';
  const impedimento = motivoParaPassarOuRemarcar(pessoas);
  if (impedimento) return impedimento;
  const [{ chamadaId }] = pessoas;
  if (pessoas.some((pessoa) => pessoa.chamadaId !== chamadaId)) {
    return 'Marque só pessoas da mesma chamada.';
  }
  if (!chamadas) return 'As chamadas da banca ainda não foram carregadas.';
  const chamada = chamadas.find(({ id }) => id === chamadaId);
  return motivoDaForma(chamada?.formaDaSessao, pessoas.length);
}

function motivoDaForma(
  forma: ChamadaDaAgendaDto['formaDaSessao'] | undefined,
  pessoas: number,
): string | null {
  if (!forma) return 'A forma da sessão não está declarada nesta chamada: nela não se agenda.';
  return forma.codigo === FormaDaSessaoCodigo.VIDEOCONFERENCIA && pessoas > 1
    ? UMA_POR_VIDEO
    : null;
}

/** Por que a sessão não pode ser alterada; nulo quando se pode. */
export function motivoParaAlterar({ acoes, forma }: SessaoAgendadaDto): string | null {
  const dados = acoes?.alterarDados;
  if (!dados?.permitida) return dados?.motivo ?? 'Não é possível alterar esta sessão.';
  if (forma.codigo === FormaDaSessaoCodigo.PRESENCIAL) return null;
  return motivoParaAlterarHorario(acoes?.alterarHorario);
}

function motivoParaAlterarHorario(
  acao: NonNullable<SessaoAgendadaDto['acoes']>['alterarHorario'] | undefined,
): string | null {
  if (acao?.permitida) return null;
  return acao?.motivo ?? 'Não é possível alterar o horário.';
}

/**
 * Por que as pessoas marcadas não entram na sessão. O que a sessão permite vem da API; o resto é o
 * que a própria marcação já mostra.
 */
export function motivoParaIncluir(
  pessoas: readonly PessoaMarcada[],
  sessao: SessaoAgendadaDto,
): string | null {
  const acao = sessao.acoes?.incluirParticipantes;
  if (!acao?.permitida) return acao?.motivo ?? 'Não é possível incluir pessoas nesta sessão.';
  if (pessoas.length === 0) return 'Marque antes quem vai entrar nesta sessão.';
  const impedimento = motivoParaPassarOuRemarcar(pessoas);
  if (impedimento) return impedimento;
  return motivoDasMarcadas(pessoas, sessao);
}

function motivoParaPassarOuRemarcar(pessoas: readonly PessoaMarcada[]): string | null {
  return (
    pessoas.find((pessoa) => pessoa.sessaoDeOrigem?.motivoParaPassarOuRemarcar)?.sessaoDeOrigem
      ?.motivoParaPassarOuRemarcar ?? null
  );
}

function motivoDasMarcadas(
  pessoas: readonly PessoaMarcada[],
  sessao: SessaoAgendadaDto,
): string | null {
  if (pessoas.some((pessoa) => pessoa.chamadaId !== sessao.chamadaId)) {
    return 'Há pessoa marcada de outra chamada.';
  }
  if (pessoas.some((pessoa) => pessoa.sessaoDeOrigemId === sessao.id)) {
    return 'Há pessoa marcada que já está nesta sessão.';
  }
  return motivoDaForma(sessao.forma, pessoas.length);
}
