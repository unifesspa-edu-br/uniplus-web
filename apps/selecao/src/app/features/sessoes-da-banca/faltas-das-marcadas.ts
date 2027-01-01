import type { RecusaDoComando } from '@uniplus/shared-core/http';
import type {
  ChamadaDaAgendaDto,
  PedidoDeFaltasDto,
  PresencaNaSessaoRequest,
} from '@uniplus/shared-data/selecao';

import type { PessoaMarcada } from './marcacao-de-pessoas';

export function motivosParaRegistrarFaltas(
  pessoas: readonly PessoaMarcada[],
  chamadas: readonly ChamadaDaAgendaDto[] | undefined,
): string[] {
  if (!pessoas.length) return ['Marque as pessoas que faltaram.'];
  const motivos = new Set<string>();
  const chamadaId = pessoas[0].chamadaId;
  const chamadasDiferentes = pessoas.some((pessoa) => pessoa.chamadaId !== chamadaId);
  if (chamadasDiferentes) motivos.add('Marque só pessoas da mesma chamada.');
  for (const pessoa of pessoas) acrescentarImpedimentos(pessoa, motivos);
  if (!chamadasDiferentes) acrescentarMotivoDaChamada(chamadaId, chamadas, motivos);
  return [...motivos];
}

function acrescentarImpedimentos(pessoa: PessoaMarcada, motivos: Set<string>): void {
  const sessao = pessoa.sessaoDeOrigem;
  if (!pessoa.sessaoDeOrigemId || !pessoa.participacaoAnteriorId || !sessao) {
    motivos.add('Há pessoa marcada sem sessão.');
    return;
  }
  if (sessao.presenca) motivos.add(PRESENCA_REGISTRADA);
  if (!sessao.frequenciaDisponivel) motivos.add(FALTA_INDISPONIVEL);
  if (!sessao.registrarFalta?.permitida) {
    motivos.add(sessao.registrarFalta?.motivo || FALTA_INDISPONIVEL);
  }
}

const FALTA_INDISPONIVEL = 'Não é possível registrar falta em uma das sessões marcadas.';
const PRESENCA_REGISTRADA =
  'Há pessoa marcada com presença ou falta já registrada. Para corrigir, use Registrar presença na sessão.';

function acrescentarMotivoDaChamada(
  chamadaId: string,
  chamadas: readonly ChamadaDaAgendaDto[] | undefined,
  motivos: Set<string>,
): void {
  const chamada = chamadas?.find(({ id }) => id === chamadaId);
  if (!chamada) motivos.add('Não foi possível ler os motivos de falta.');
  else if (!chamada.motivosDaFalta.length)
    motivos.add('O edital desta chamada não declara motivos de falta.');
}

export function pedidoDeFaltas(
  pessoas: readonly PessoaMarcada[],
  motivoId: string,
): PedidoDeFaltasDto {
  const sessoes = new Map<string, GrupoDeFaltas>();
  for (const pessoa of pessoas) acrescentarAoPedido(sessoes, pessoa, motivoId);
  return { sessoes: [...sessoes.values()] };
}

interface GrupoDeFaltas {
  sessaoId: string;
  versaoDaSessao: number;
  registros: PresencaNaSessaoRequest[];
}

function acrescentarAoPedido(
  sessoes: Map<string, GrupoDeFaltas>,
  pessoa: PessoaMarcada,
  motivoId: string,
): void {
  const sessaoId = pessoa.sessaoDeOrigemId as string;
  const sessao = sessoes.get(sessaoId) ?? {
    sessaoId,
    versaoDaSessao: (pessoa.sessaoDeOrigem as NonNullable<PessoaMarcada['sessaoDeOrigem']>)
      .versaoDaSessao,
    registros: [],
  };
  sessao.registros.push(registroDaFalta(pessoa, motivoId));
  sessoes.set(sessaoId, sessao);
}

function registroDaFalta(pessoa: PessoaMarcada, motivoId: string): PresencaNaSessaoRequest {
  return {
    participacaoId: pessoa.participacaoAnteriorId as string,
    situacao: 'FALTA' as PresencaNaSessaoRequest['situacao'],
    motivoId,
  };
}

export function recusasDasFaltas(
  recusa: RecusaDoComando | null,
  pedidoEnviado: PedidoDeFaltasDto,
): { motivo: string[]; porPessoa: ReadonlyMap<string, readonly string[]> } {
  const motivo = new Set<string>();
  const porPessoa = new Map<string, string[]>();
  for (const { field, message } of recusa?.problema?.errors ?? []) {
    const partes = /^sessoes\[(\d+)\](?:\.(.*))?$/.exec(field ?? '');
    const sessao = partes && pedidoEnviado.sessoes[Number(partes[1])];
    if (sessao && partes) distribuirRecusa(sessao, partes[2] ?? '', message, { motivo, porPessoa });
  }
  return { motivo: [...motivo], porPessoa };
}

function distribuirRecusa(
  sessao: PedidoDeFaltasDto['sessoes'][number],
  campo: string,
  mensagem: string,
  destino: { motivo: Set<string>; porPessoa: Map<string, string[]> },
): void {
  const registro = /^registros\[(\d+)\](?:\.(.*))?$/.exec(campo);
  if (registro?.[2] === 'motivoId') destino.motivo.add(mensagem);
  else if (registro) distribuirRecusaDoRegistro(sessao, registro, mensagem, destino.porPessoa);
  else {
    sessao.registros.forEach((pessoa) =>
      acrescentarRecusa(destino.porPessoa, pessoa.participacaoId, mensagem),
    );
  }
}

function distribuirRecusaDoRegistro(
  sessao: PedidoDeFaltasDto['sessoes'][number],
  registro: RegExpExecArray,
  mensagem: string,
  porPessoa: Map<string, string[]>,
): void {
  const pessoa = sessao.registros[Number(registro[1])];
  if (pessoa) acrescentarRecusa(porPessoa, pessoa.participacaoId, mensagem);
}

function acrescentarRecusa(porPessoa: Map<string, string[]>, id: string, mensagem: string): void {
  porPessoa.set(id, [...(porPessoa.get(id) ?? []), mensagem]);
}
