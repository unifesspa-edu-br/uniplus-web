import type { Page, Request, Route } from '@playwright/test';
import type { MinhaInscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { aguardarLiberacao } from './aguardar-liberacao';
import { inscricao } from './inscricao-para-refluxo';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';
import {
  inscricaoSimulada,
  SEM_ACOES,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

const ETAG_SERVIDO = inscricao(true).eTag;
const CHAVE_DE_IDEMPOTENCIA_VALIDA = /^[\x21-\x2B\x2D-\x3A\x3C-\x7E]{1,255}$/;
const CABECALHOS = {
  ...CABECALHOS_DA_API,
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
};
const CAMINHO = /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao(\/cancelamento)?$/;

type Cenario = {
  acao: 'cancelar' | 'descartar';
  antes: MinhaInscricaoDto;
  depois: (corpo: unknown) => readonly MinhaInscricaoDto[];
};
export type PedidoRecebido = { metodo: string; corpo: unknown };
export type AcaoSimulada = {
  pedidosRecebidos: () => number;
  pedidoRecebido: () => PedidoRecebido | null;
  recusas: () => readonly string[];
  liberar: () => void;
};
type Estado = {
  cenario: Cenario;
  lista: MinhaInscricaoDto[];
  pedidos: number;
  pedido: PedidoRecebido | null;
  divergencias: string[];
  espera: Promise<void>;
};

export function inscricaoParaCancelar(): MinhaInscricaoDto {
  return { ...inscricaoSimulada(true), acoes: { ...SEM_ACOES, podeCancelar: true } };
}

export function inscricaoParaDescartar(): MinhaInscricaoDto {
  return { ...inscricaoSimulada(), acoes: { ...SEM_ACOES, podeDescartar: true } };
}

export function inscricaoCanceladaComMotivo(motivo: string | null): MinhaInscricaoDto {
  return {
    ...inscricaoSimulada(true),
    situacao: { codigo: 'CANCELADA' as SituacaoInscricaoCodigo, rotulo: 'Cancelada' },
    acoes: SEM_ACOES,
    canceladaEm: '2026-12-18T12:00:00Z',
    motivoDoCancelamento: motivo,
    numeroDoUltimoComprovante: null,
  };
}

function corpoRecebido(pedido: Request): unknown {
  if (pedido.postData() === null) return null;
  try {
    return pedido.postDataJSON() as unknown;
  } catch {
    return pedido.postData();
  }
}

function motivoValido(corpo: unknown): boolean {
  if (corpo === null) return true;
  if (typeof corpo !== 'object' || Array.isArray(corpo)) return false;
  return (
    Object.keys(corpo).every((chave) => chave === 'motivo') &&
    (!('motivo' in corpo) || typeof corpo.motivo === 'string' || corpo.motivo === null)
  );
}

function divergenciasDoCancelamento(pedido: Request, corpo: unknown): string[] {
  const divergencias: string[] = [];
  const cabecalhos = pedido.headers();
  if (pedido.method() !== 'POST') divergencias.push('Método inesperado');
  if (cabecalhos['if-match'] !== ETAG_SERVIDO) divergencias.push('If-Match inválido');
  if (!CHAVE_DE_IDEMPOTENCIA_VALIDA.test(cabecalhos['idempotency-key'] ?? ''))
    divergencias.push('Idempotency-Key inválida');
  if (!motivoValido(corpo)) divergencias.push('Corpo inválido');
  return divergencias;
}

function divergenciasDoDescarte(pedido: Request): string[] {
  const divergencias: string[] = [];
  const cabecalhos = pedido.headers();
  if (pedido.method() !== 'DELETE') divergencias.push('Método inesperado');
  if (cabecalhos['if-match'] !== ETAG_SERVIDO) divergencias.push('If-Match inválido');
  if ('idempotency-key' in cabecalhos) divergencias.push('Idempotency-Key inesperada');
  if (pedido.postData() !== null) divergencias.push('Corpo inválido');
  return divergencias;
}

function divergenciasDoPedido(pedido: Request, corpo: unknown, acao: Cenario['acao']): string[] {
  return acao === 'cancelar'
    ? divergenciasDoCancelamento(pedido, corpo)
    : divergenciasDoDescarte(pedido);
}

function caminhoDaLeitura(cenario: Cenario): string {
  return `/api/selecao/processos-seletivos/${cenario.antes.processoSeletivoId}/inscricao`;
}

function caminhoDaAcao(cenario: Cenario): string {
  const caminho = caminhoDaLeitura(cenario);
  return cenario.acao === 'cancelar' ? `${caminho}/cancelamento` : caminho;
}

function divergenciaDoCaminho(pedido: Request, caminho: string): string[] {
  return new URL(pedido.url()).pathname === caminho ? [] : ['Caminho inesperado'];
}

function recusar(rota: Route): Promise<void> {
  return rota.fulfill({
    status: 422,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    body: JSON.stringify({ title: 'Pedido inválido', status: 422 }),
  });
}

async function responderAcao(rota: Route, estado: Estado): Promise<void> {
  estado.pedidos += 1;
  const pedido = rota.request();
  const corpo = corpoRecebido(pedido);
  estado.pedido = { metodo: pedido.method(), corpo };
  const divergencias = divergenciasDoPedido(pedido, corpo, estado.cenario.acao);
  divergencias.push(...divergenciaDoCaminho(pedido, caminhoDaAcao(estado.cenario)));
  estado.divergencias.push(...divergencias);
  await estado.espera;
  if (divergencias.length) return recusar(rota);
  // A lista deve estar atualizada antes de a tela receber a resposta e recarregá-la.
  estado.lista.splice(0, estado.lista.length, ...estado.cenario.depois(corpo));
  await rota.fulfill({ status: 204, headers: CABECALHOS });
}

function responderLeitura(rota: Route, estado: Estado): Promise<void> {
  const divergencias = divergenciaDoCaminho(rota.request(), caminhoDaLeitura(estado.cenario));
  estado.divergencias.push(...divergencias);
  if (divergencias.length) return recusar(rota);
  return rota.fulfill({
    status: 200,
    headers: CABECALHOS,
    contentType: 'application/vnd.uniplus.inscricao.v1+json',
    body: JSON.stringify(inscricao(estado.cenario.acao === 'cancelar')),
  });
}

function responder(rota: Route, estado: Estado): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: CABECALHOS });
  if (pedido.method() === 'GET') return responderLeitura(rota, estado);
  return responderAcao(rota, estado);
}

function estadoInicial(cenario: Cenario, espera: Promise<void>): Estado {
  return {
    cenario,
    lista: [cenario.antes],
    pedidos: 0,
    pedido: null,
    divergencias: [],
    espera,
  };
}

export async function simularAcaoDaInscricao(page: Page, cenario: Cenario): Promise<AcaoSimulada> {
  const liberacao = aguardarLiberacao();
  const estado = estadoInicial(cenario, liberacao.espera);
  await simularMinhasInscricoes(page, estado.lista);
  await page.route(
    (url) => CAMINHO.test(url.pathname),
    (rota) => responder(rota, estado),
  );
  return {
    pedidosRecebidos: () => estado.pedidos,
    pedidoRecebido: () => estado.pedido,
    recusas: (): readonly string[] => estado.divergencias,
    liberar: liberacao.liberar,
  };
}
