import type { Page, Request, Route } from '@playwright/test';
import type {
  ReciboDoRecursoDto,
  RecursoDaInscricaoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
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
  /** Quantas respostas de envio se perdem: a API grava a versão e a tela não fica sabendo. */
  respostasAPerder: number;
  /** O recibo de cada chave de repetição já atendida. */
  readonly recibos: Map<string, ReciboDoRecursoDto>;
  /** O corpo da última versão recebida, para reconhecer o envio sem mudança. */
  corpoGravado: string | null;
  /** As respostas da última versão recebida, que a leitura do recurso devolve; nulo antes dela. */
  respostasRecebidas: RecursoRequest['respostas'] | null;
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

function registrarEnvio(api: ApiSimuladaDoRecurso, pedido: Request): EnvioObservado {
  const envio: EnvioObservado = {
    metodo: pedido.method(),
    ifMatch: pedido.headers()['if-match'] ?? null,
    chave: pedido.headers()['idempotency-key'] ?? null,
    corpo: pedido.postDataJSON() as RecursoRequest,
  };
  api.envios.push(envio);
  return envio;
}

function novaVersao(api: ApiSimuladaDoRecurso, corpo: RecursoRequest): ReciboDoRecursoDto {
  const versao = versaoEnviada(api) + 1;
  const [resposta] = Object.values(corpo.respostas ?? {});
  api.respostaDoComprovante = String(resposta ?? api.respostaDoComprovante);
  api.corpoGravado = JSON.stringify(corpo);
  api.respostasRecebidas = corpo.respostas;
  const instante = recibo(versao).apresentadaEm;
  api.situacao = {
    ...api.situacao,
    recurso: { versaoAtual: versao, apresentadoEm: instante, ultimaVersaoEm: instante },
    podeApresentar: false,
    podeAlterar: true,
  };
  return recibo(versao);
}

/** A alteração com o mesmo conteúdo devolve a versão que já valia. */
function gravar(api: ApiSimuladaDoRecurso, envio: EnvioObservado): ReciboDoRecursoDto {
  const semMudanca = api.corpoGravado === JSON.stringify(envio.corpo);
  return semMudanca ? recibo(versaoEnviada(api)) : novaVersao(api, envio.corpo);
}

function recusaDe(status: number, codigo: string): RecusaDoEnvio {
  return { status, code: `uniplus.selecao.recurso.${codigo}`, detail: 'Envio recusado.' };
}

/** O que a API recusa por si: apresentar duas vezes e alterar sem a marca da última versão. */
function recusaDaVersao(
  api: ApiSimuladaDoRecurso,
  { metodo, ifMatch }: EnvioObservado,
): RecusaDoEnvio | null {
  const versao = versaoEnviada(api);
  if (metodo === 'POST') return versao === 0 ? null : recusaDe(409, 'ja_apresentado');
  if (ifMatch === null) return recusaDe(428, 'precondicao_requerida');
  return ifMatch === `"${versao}"` ? null : recusaDe(412, 'precondicao_falhou');
}

function entregar(api: ApiSimuladaDoRecurso, rota: Route, gravado: ReciboDoRecursoDto) {
  if (api.respostasAPerder === 0) return responderJson(rota, gravado);
  api.respostasAPerder -= 1;
  return rota.abort('failed');
}

/** A repetição com a mesma chave devolve o recibo guardado, sem olhar a versão atual. */
function responderEnvio(api: ApiSimuladaDoRecurso, rota: Route): Promise<void> {
  const envio = registrarEnvio(api, rota.request());
  const jaAtendido = api.recibos.get(envio.chave ?? '');
  if (jaAtendido) return entregar(api, rota, jaAtendido);
  const forcada = api.recusas.shift();
  api.situacao = forcada?.passaAInformar ?? api.situacao;
  const recusa = forcada ?? recusaDaVersao(api, envio);
  if (recusa) return recusar(rota, recusa);
  const gravado = gravar(api, envio);
  api.recibos.set(envio.chave ?? '', gravado);
  return entregar(api, rota, gravado);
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
  return responderRecursoGravado(api, rota);
}

function responderRecursoGravado(api: ApiSimuladaDoRecurso, rota: Route) {
  const versao = versaoEnviada(api);
  const gravado = recursoGravado(versao);
  const respostas = api.respostasRecebidas ?? gravado.respostas;
  return responderJson(rota, { ...gravado, respostas }, { ETag: `"${versao}"` });
}

function responder(api: ApiSimuladaDoRecurso, rota: Route): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.method() !== 'GET') return responderEnvio(api, rota);
  const resto = new URL(pedido.url()).pathname.split('/inscricao/recursos')[1];
  return responderLeitura(api, rota, resto.split('/').filter(Boolean));
}

/** A API antes de qualquer envio do teste. */
function apiSemEnvios(situacao: RecursoDaInscricaoDto): ApiSimuladaDoRecurso {
  return {
    situacao,
    respostaDoComprovante: 'Peço a revisão da nota de redação.',
    recusas: [],
    envios: [],
    respostasAPerder: 0,
    recibos: new Map(),
    corpoGravado: null,
    respostasRecebidas: null,
  };
}

/** Simula as rotas do recurso; o login e o resto seguem para a pilha real. */
export async function simularApiDoRecurso(
  page: Page,
  situacao: RecursoDaInscricaoDto,
): Promise<ApiSimuladaDoRecurso> {
  const api = apiSemEnvios(situacao);
  await page.route(ROTAS_DO_RECURSO, (rota) => responder(api, rota));
  return api;
}
