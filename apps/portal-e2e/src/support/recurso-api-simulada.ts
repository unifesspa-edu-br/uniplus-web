import type { Page, Request, Route } from '@playwright/test';
import type { RecursoDaInscricaoDto, RecursoRequest } from '@uniplus/shared-data/selecao';
import {
  FORMULARIO_DO_RECURSO,
  comprovanteDoRecurso,
  recibo,
  recursoGravado,
  versoes,
} from './recurso-respostas-simuladas';

/** A recusa que a API devolve a um envio, na forma de `application/problem+json`. */
export interface RecusaDoEnvio {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly errors?: readonly { field: string; code: string; message: string }[];
  /** A situação que a lista passa a informar, como quando outra aba enviou antes. */
  readonly passaAInformar?: RecursoDaInscricaoDto;
}

export interface EnvioObservado {
  readonly metodo: string;
  readonly ifMatch: string | null;
  readonly chave: string | null;
  readonly corpo: RecursoRequest;
}

/** O que a API simulada informa; o teste troca a situação e enfileira recusas. */
export interface ApiSimuladaDoRecurso {
  situacao: RecursoDaInscricaoDto;
  respostaDoComprovante: string;
  readonly recusas: RecusaDoEnvio[];
  readonly envios: EnvioObservado[];
}

const ROTAS_DO_RECURSO =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/recursos(\/[^?]*)?(\?.*)?$/;

function cabecalhos(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ??
      'authorization, accept, content-type, if-match, idempotency-key',
    'access-control-expose-headers': 'ETag',
  };
}

function responderJson(rota: Route, json: unknown, extras: Record<string, string> = {}) {
  return rota.fulfill({ headers: { ...cabecalhos(rota.request()), ...extras }, json });
}

function versaoEnviada(api: ApiSimuladaDoRecurso): number {
  return api.situacao.recurso?.versaoAtual ?? 0;
}

function recusar(rota: Route, recusa: RecusaDoEnvio): Promise<void> {
  const { status, code, detail, errors } = recusa;
  return rota.fulfill({
    status,
    headers: cabecalhos(rota.request()),
    contentType: 'application/problem+json',
    body: JSON.stringify({ type: 'about:blank', title: detail, status, code, detail, errors }),
  });
}

function registrarEnvio(api: ApiSimuladaDoRecurso, pedido: Request): void {
  api.envios.push({
    metodo: pedido.method(),
    ifMatch: pedido.headers()['if-match'] ?? null,
    chave: pedido.headers()['idempotency-key'] ?? null,
    corpo: pedido.postDataJSON() as RecursoRequest,
  });
}

/** O envio aceito vira a versão seguinte; a justificativa enviada é a que o comprovante mostra. */
function receber(api: ApiSimuladaDoRecurso, rota: Route): Promise<void> {
  const versao = versaoEnviada(api) + 1;
  const [resposta] = Object.values(api.envios.at(-1)?.corpo.respostas ?? {});
  api.respostaDoComprovante = String(resposta ?? api.respostaDoComprovante);
  const instante = recibo(versao).apresentadaEm;
  api.situacao = {
    ...api.situacao,
    recurso: { versaoAtual: versao, apresentadoEm: instante, ultimaVersaoEm: instante },
    podeApresentar: false,
    podeAlterar: true,
  };
  return responderJson(rota, recibo(versao));
}

function responderEnvio(api: ApiSimuladaDoRecurso, rota: Route): Promise<void> {
  registrarEnvio(api, rota.request());
  const recusa = api.recusas.shift();
  if (!recusa) return receber(api, rota);
  api.situacao = recusa.passaAInformar ?? api.situacao;
  return recusar(rota, recusa);
}

/** Só a última versão é a que vale; o conteúdo digitado no teste é o dela. */
function responderComprovante(api: ApiSimuladaDoRecurso, rota: Route, numero: number) {
  const vale = numero === versaoEnviada(api);
  const resposta = vale ? api.respostaDoComprovante : `Texto gravado na versão ${numero}.`;
  return responderJson(rota, comprovanteDoRecurso(numero, resposta, vale));
}

function responderLeitura(api: ApiSimuladaDoRecurso, rota: Route, partes: string[]) {
  const [prazo, recurso, numero] = partes;
  if (!prazo) return responderJson(rota, [api.situacao]);
  if (recurso === 'formulario') return responderJson(rota, FORMULARIO_DO_RECURSO);
  if (recurso === 'versoes' && numero) return responderComprovante(api, rota, Number(numero));
  if (recurso === 'versoes') return responderJson(rota, versoes(versaoEnviada(api)));
  const versao = versaoEnviada(api);
  return responderJson(rota, recursoGravado(versao), { ETag: `"${versao}"` });
}

function responder(api: ApiSimuladaDoRecurso, rota: Route): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.method() !== 'GET') return responderEnvio(api, rota);
  const resto = new URL(pedido.url()).pathname.split('/inscricao/recursos')[1];
  return responderLeitura(api, rota, resto.split('/').filter(Boolean));
}

/** Simula as rotas do recurso; o login e o resto seguem para a pilha real. */
export async function simularApiDoRecurso(
  page: Page,
  situacao: RecursoDaInscricaoDto,
): Promise<ApiSimuladaDoRecurso> {
  const api: ApiSimuladaDoRecurso = {
    situacao,
    respostaDoComprovante: 'Peço a revisão da nota de redação.',
    recusas: [],
    envios: [],
  };
  await page.route(ROTAS_DO_RECURSO, (rota) => responder(api, rota));
  return api;
}
