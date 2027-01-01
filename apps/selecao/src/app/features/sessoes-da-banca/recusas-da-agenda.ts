import { STATUS_HTTP, type RecusaDoComando } from '@uniplus/shared-core/http';
import {
  SOMENTE_AS_MENSAGENS_DA_API,
  recusaVista,
  type RecusaVista,
} from '@uniplus/shared-ui/components';

const PARTICIPACAO_MUDOU = 'uniplus.selecao.sessao_da_banca.participacao_mudou';
const SESSAO_ALTERADA = 'uniplus.selecao.sessao_da_banca.alterada_por_outra_pessoa';
const BANCA_ENCERRADA = 'uniplus.selecao.cadastro_de_bancas.banca_encerrada';
const DE_UMA_PESSOA = /^participantes\[(\d+)\]/;
const DE_UM_REGISTRO = /^registros\[(\d+)\](?:\.|$)/;
const DE_UMA_SESSAO = /^sessoes\[(\d+)\](?:\.|$)/;
const LISTAS_DESATUALIZADAS: readonly number[] = [
  STATUS_HTTP.SEM_PERMISSAO,
  STATUS_HTTP.NAO_ENCONTRADO,
  STATUS_HTTP.CONFLITO,
];

function causas(recusa: RecusaDoComando | null) {
  return recusa?.problema?.errors ?? [];
}

/** A recusa pronta para o diálogo, com o texto de cada campo apontado pelo servidor. */
export function recusaDaAgenda(recusa: RecusaDoComando | null): RecusaVista {
  const campos: Record<string, string> = {};
  for (const { field, message } of causas(recusa)) {
    if (
      field &&
      !DE_UMA_PESSOA.test(field) &&
      !DE_UM_REGISTRO.test(field) &&
      !DE_UMA_SESSAO.test(field)
    )
      campos[field] ??= message;
  }
  return { ...recusaVista(recusa, {}, SOMENTE_AS_MENSAGENS_DA_API), campos };
}

/** As recusas do registro, identificadas pela pessoa e pelo campo enviado. */
export function recusasDoRegistro(
  recusa: RecusaDoComando | null,
  registros: readonly { participacaoId: string }[],
): ReadonlyMap<string, readonly string[]> {
  const porPessoa = new Map<string, string[]>();
  for (const { field, message } of causas(recusa)) {
    const partes = /^registros\[(\d+)\](?:\.(.+))?$/.exec(field ?? '');
    const pessoa = partes && registros[Number(partes[1])];
    if (!pessoa || !partes) continue;
    const campo = partes[2] === 'situacao' || partes[2] === 'motivoId' ? partes[2] : '';
    const chave = `${pessoa.participacaoId}:${campo}`;
    porPessoa.set(chave, [...(porPessoa.get(chave) ?? []), message]);
  }
  return porPessoa;
}

/** As recusas de cada pessoa, pela posição dela no pedido. */
export function recusasPorPessoa(
  recusa: RecusaDoComando | null,
): ReadonlyMap<number, readonly string[]> {
  const porPosicao = new Map<number, string[]>();
  for (const { field, message } of causas(recusa)) {
    const posicao = DE_UMA_PESSOA.exec(field ?? '')?.[1];
    if (posicao === undefined) continue;
    const indice = Number(posicao);
    porPosicao.set(indice, [...(porPosicao.get(indice) ?? []), message]);
  }
  return porPosicao;
}

export function outraPessoaMudouASessao(recusa: RecusaDoComando | null): boolean {
  const problema = recusa?.problema;
  if (!problema) return false;
  return (
    problema.status === STATUS_HTTP.PRECONDICAO_FALHOU ||
    problema.code === PARTICIPACAO_MUDOU ||
    problema.code === SESSAO_ALTERADA ||
    causas(recusa).some(({ code }) => code === PARTICIPACAO_MUDOU || code === SESSAO_ALTERADA)
  );
}

/** O texto da API quando a banca foi encerrada com a tela aberta; nulo em outra recusa. */
export function textoDaBancaEncerrada(recusa: RecusaDoComando | null): string | null {
  const problema = recusa?.problema;
  if (problema?.code !== BANCA_ENCERRADA) return null;
  return recusaDaAgenda(recusa).gerais[0]?.mensagem ?? null;
}

/** A recusa mostra que o que está em tela pode não valer mais. */
export function listasDesatualizadas(recusa: RecusaDoComando | null): boolean {
  return LISTAS_DESATUALIZADAS.includes(recusa?.problema?.status ?? 0);
}
