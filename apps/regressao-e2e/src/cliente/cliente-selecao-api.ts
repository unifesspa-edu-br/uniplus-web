import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import type {
  InscricaoDto,
  AvaliacaoDaInscricaoDto,
  ReciboDaInscricaoDto,
  ComprovanteDaInscricaoDto,
  FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import { cabecalhosLeitura, cabecalhosEscrita } from './cabecalhos';
import type { APIRequestContext } from '@playwright/test';
import type { RegrasDoFormulario } from '@uniplus/shared-inscricao/formulario';

export type FormularioApresentadoDto = Omit<FormularioApresentadoDoProcessoDto, 'formulario'> & {
  readonly formulario: Omit<FormularioApresentadoDoProcessoDto['formulario'], 'regras'> & {
    readonly regras: RegrasDoFormulario;
  };
};

export type OfertaDoProcesso = InscricaoDto['escolhasDeCurso']['ofertas'][number];
export type TermoDoFormulario = FormularioApresentadoDto['formulario']['termos'][number];

export type ErroEnvio = Partial<Pick<ProblemValidationError, 'field' | 'code'>>;
export type AutenticacaoEnvio = { readonly token: string; readonly etag: string };

type ProblemDetailsApi = Partial<Pick<ProblemDetails, 'code' | 'title' | 'detail'>> & {
  readonly errors?: readonly ErroEnvio[];
};

export interface ResultadoEnvioApi {
  readonly status: number;
  readonly recibo?: ReciboDaInscricaoDto;
  readonly problema?: ProblemDetailsApi;
}

export interface DestinoInscricao {
  readonly apiBaseUrl: string;
  readonly processoId: string;
}

function urlInscricao(destino: DestinoInscricao, sufixo = ''): string {
  return `${destino.apiBaseUrl}/api/selecao/processos-seletivos/${destino.processoId}/inscricao${sufixo}`;
}

function conferirRedirecionamento(status: number): void {
  if (status >= 300 && status < 400) {
    throw new ErroMensagemSegura(`Redirecionamento inesperado: HTTP ${status}.`);
  }
}

export async function obterInscricaoAtual(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
): Promise<InscricaoDto | null> {
  const resp = await request.get(urlInscricao(destino), {
    headers: cabecalhosLeitura(token, 'application/vnd.uniplus.inscricao.v1+json'),
  });
  conferirRedirecionamento(resp.status());
  return resp.ok() ? ((await resp.json()) as InscricaoDto) : null;
}

async function cancelarEnviada(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  etag: string,
): Promise<void> {
  const resp = await request.post(urlInscricao(destino, '/cancelamento'), {
    headers: cabecalhosEscrita(token, 'application/json', etag),
    data: { motivo: 'Limpeza de cenário automatizado de regressão' },
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao cancelar inscrição anterior (${resp.status()}).`);
  }
}

async function excluirRascunho(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  etag: string,
): Promise<void> {
  const headers = { ...cabecalhosLeitura(token, 'application/json'), 'If-Match': etag };
  const resp = await request.delete(urlInscricao(destino), { headers });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(
      `Falha ao excluir rascunho de inscrição anterior (${resp.status()}).`,
    );
  }
}

export async function limparInscricaoAnterior(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
): Promise<void> {
  const atual = await obterInscricaoAtual(request, destino, token);
  if (!atual) {
    return;
  }
  await (atual.situacao?.codigo === 'RASCUNHO'
    ? excluirRascunho(request, destino, token, atual.eTag)
    : cancelarEnviada(request, destino, token, atual.eTag));
}

export async function iniciarInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
): Promise<InscricaoDto> {
  const resp = await request.post(urlInscricao(destino), {
    headers: cabecalhosLeitura(token, 'application/vnd.uniplus.inscricao.v1+json'),
    data: {},
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao iniciar inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as InscricaoDto;
}

export async function obterFormulariosInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
): Promise<readonly FormularioApresentadoDto[]> {
  const resp = await request.get(urlInscricao(destino, '/formularios'), {
    headers: cabecalhosLeitura(token, 'application/vnd.uniplus.formularios-inscricao.v1+json'),
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao ler formulários da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as readonly FormularioApresentadoDto[];
}

const TIPO_AVALIACAO = 'application/vnd.uniplus.avaliacao-da-inscricao.v1+json';

export async function avaliarRespostas(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  corpo: Record<string, unknown>,
): Promise<AvaliacaoDaInscricaoDto> {
  const headers = cabecalhosLeitura(token, TIPO_AVALIACAO);
  const resp = await request.post(urlInscricao(destino, '/avaliacoes'), { headers, data: corpo });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao avaliar respostas da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as AvaliacaoDaInscricaoDto;
}

function cabecalhosEnvio(auth: AutenticacaoEnvio) {
  return cabecalhosEscrita(
    auth.token,
    'application/vnd.uniplus.recibo-da-inscricao.v1+json',
    auth.etag,
  );
}

async function interpretarEnvio(
  resp: import('@playwright/test').APIResponse,
): Promise<ResultadoEnvioApi> {
  const json = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  return resp.ok()
    ? { status: resp.status(), recibo: json as unknown as ReciboDaInscricaoDto }
    : { status: resp.status(), problema: json as ProblemDetailsApi };
}

export async function submeterInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  auth: AutenticacaoEnvio,
  corpo: Record<string, unknown>,
): Promise<ResultadoEnvioApi> {
  const resp = await request.post(urlInscricao(destino, '/envio'), {
    headers: cabecalhosEnvio(auth),
    data: corpo,
  });
  conferirRedirecionamento(resp.status());
  return interpretarEnvio(resp);
}

export async function obterComprovanteInscricao(
  request: APIRequestContext,
  apiBaseUrl: string,
  recibo: ReciboDaInscricaoDto,
  token: string,
): Promise<ComprovanteDaInscricaoDto> {
  const url = `${apiBaseUrl}/api/selecao/inscricoes/${recibo.inscricaoId}/comprovantes/${recibo.numeroDoComprovante}`;
  const resp = await request.get(url, {
    headers: cabecalhosLeitura(token, 'application/vnd.uniplus.comprovante-inscricao.v1+json'),
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao ler comprovante da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as ComprovanteDaInscricaoDto;
}
