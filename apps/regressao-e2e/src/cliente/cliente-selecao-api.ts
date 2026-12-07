import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import * as crypto from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import type { RegrasDoFormulario } from '@uniplus/shared-inscricao/formulario';

export interface OfertaCertameResumo {
  readonly ofertaCursoOrigemId: string;
  readonly nome: string;
  readonly cursoNome: string;
  readonly cursoGrau: string;
  readonly unidadeOfertanteNome: string;
}

export interface TermoApresentadoDto {
  readonly codigo: string;
  readonly versaoId: string;
  readonly codigoNasRegras: string;
  readonly obrigatorio?: boolean;
  readonly conteudo?: { readonly hashVersao?: string };
}

export interface FormularioApresentadoDto {
  readonly codigo: string;
  readonly formulario?: {
    readonly termos?: readonly TermoApresentadoDto[];
    readonly coleta: { readonly itens: readonly { readonly dadoCodigo: string }[] };
    readonly regras: RegrasDoFormulario;
    readonly pressupostos?: {
      readonly datasDeReferenciaDosDados?: readonly {
        readonly dado: string;
        readonly data: string;
      }[];
    };
  };
}

export interface ModalidadeDaInscricaoDto {
  readonly codigo: string;
  readonly nome: string;
  readonly ordem: number;
}

export interface AvaliacaoDaInscricaoDto {
  readonly modalidades?: {
    readonly derivada: boolean;
    readonly itens: readonly ModalidadeDaInscricaoDto[];
  };
  readonly modalidadesSegundaOpcao?: {
    readonly derivada: boolean;
    readonly itens: readonly ModalidadeDaInscricaoDto[];
  } | null;
}

export interface InscricaoDtoApi {
  readonly id: string;
  readonly eTag: string;
  readonly situacao?: { readonly codigo: string };
  readonly formulario?: {
    readonly respostas?: Readonly<Record<string, unknown>>;
  };
  readonly escolhasDeCurso?: {
    readonly ofertaCursoId?: string | null;
    readonly ofertaCursoSegundaOpcaoId?: string | null;
    readonly ofertaCursoListaDeEsperaId?: string | null;
    readonly indicaCursoDaListaDeEspera?: boolean;
    readonly ofertas?: readonly OfertaCertameResumo[];
  };
  readonly avaliacao?: AvaliacaoDaInscricaoDto;
}

export interface ReciboDaInscricaoApi {
  readonly inscricaoId: string;
  readonly numeroInscricao: string;
  readonly numeroDoComprovante: number;
}

export interface ComprovanteInscricaoApi {
  readonly candidato?: {
    readonly nomeCivil: string;
    readonly nomeSocial?: string | null;
    readonly usaNomeSocial: boolean;
    readonly cpfMascarado: string;
  };
  readonly inscricao?: {
    readonly inscricaoId: string;
    readonly numero: number;
    readonly total: number;
    readonly vale: boolean;
    readonly envio: {
      readonly numeroInscricao: string;
      readonly hashIntegridade: string;
    };
  };
  readonly escolhasDeCurso?: {
    readonly indicaCursoDaListaDeEspera: boolean;
    readonly ordemDaOpcaoNaListaDeEspera: number | null;
    readonly opcoesDeCurso: readonly {
      readonly ordem: number;
      readonly nome: string;
      readonly modalidades?: readonly { readonly codigo: string }[];
    }[];
  };
  readonly formulario?: {
    readonly termosAceitos?: readonly { readonly codigo: string }[];
  };
}

export interface ProblemDetailsApi {
  readonly code?: string;
  readonly title?: string;
  readonly detail?: string;
  readonly errors?: readonly { readonly field?: string; readonly code?: string }[];
}

export interface ResultadoEnvioApi {
  readonly status: number;
  readonly recibo?: ReciboDaInscricaoApi;
  readonly problema?: ProblemDetailsApi;
}

export interface DestinoInscricao {
  readonly apiBaseUrl: string;
  readonly processoId: string;
}

function cabecalhos(
  token: string,
  accept: string,
  extras?: Readonly<Record<string, string>>,
): Record<string, string> {
  return { Authorization: `Bearer ${token}`, Accept: accept, ...extras };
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
): Promise<InscricaoDtoApi | null> {
  const resp = await request.get(urlInscricao(destino), {
    headers: cabecalhos(token, 'application/vnd.uniplus.inscricao.v1+json'),
  });
  conferirRedirecionamento(resp.status());
  return resp.ok() ? ((await resp.json()) as InscricaoDtoApi) : null;
}

async function cancelarEnviada(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  etag: string,
): Promise<void> {
  const extras = { 'If-Match': etag, 'Idempotency-Key': crypto.randomUUID() };
  const resp = await request.post(urlInscricao(destino, '/cancelamento'), {
    headers: cabecalhos(token, 'application/json', extras),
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
  const headers = cabecalhos(token, 'application/json', { 'If-Match': etag });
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
): Promise<InscricaoDtoApi> {
  const resp = await request.post(urlInscricao(destino), {
    headers: cabecalhos(token, 'application/vnd.uniplus.inscricao.v1+json'),
    data: {},
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao iniciar inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as InscricaoDtoApi;
}

export async function obterFormulariosInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
): Promise<readonly FormularioApresentadoDto[]> {
  const resp = await request.get(urlInscricao(destino, '/formularios'), {
    headers: cabecalhos(token, 'application/vnd.uniplus.formularios-inscricao.v1+json'),
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao ler formulários da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as readonly FormularioApresentadoDto[];
}

export async function avaliarRespostas(
  request: APIRequestContext,
  destino: DestinoInscricao,
  token: string,
  corpo: Record<string, unknown>,
): Promise<AvaliacaoDaInscricaoDto> {
  const headers = cabecalhos(token, 'application/vnd.uniplus.avaliacao-da-inscricao.v1+json');
  const resp = await request.post(urlInscricao(destino, '/avaliacoes'), { headers, data: corpo });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao avaliar respostas da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as AvaliacaoDaInscricaoDto;
}

function cabecalhosEnvio(auth: { readonly token: string; readonly etag: string }) {
  const extras = { 'If-Match': auth.etag, 'Idempotency-Key': crypto.randomUUID() };
  return cabecalhos(auth.token, 'application/vnd.uniplus.recibo-da-inscricao.v1+json', extras);
}

async function interpretarEnvio(
  resp: import('@playwright/test').APIResponse,
): Promise<ResultadoEnvioApi> {
  const json = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  return resp.ok()
    ? { status: resp.status(), recibo: json as unknown as ReciboDaInscricaoApi }
    : { status: resp.status(), problema: json as ProblemDetailsApi };
}

export async function submeterInscricao(
  request: APIRequestContext,
  destino: DestinoInscricao,
  auth: { readonly token: string; readonly etag: string },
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
  recibo: ReciboDaInscricaoApi,
  token: string,
): Promise<ComprovanteInscricaoApi> {
  const url = `${apiBaseUrl}/api/selecao/inscricoes/${recibo.inscricaoId}/comprovantes/${recibo.numeroDoComprovante}`;
  const resp = await request.get(url, {
    headers: cabecalhos(token, 'application/vnd.uniplus.comprovante-inscricao.v1+json'),
  });
  if (!resp.ok()) {
    throw new ErroMensagemSegura(`Falha ao ler comprovante da inscrição: HTTP ${resp.status()}.`);
  }
  return (await resp.json()) as ComprovanteInscricaoApi;
}
