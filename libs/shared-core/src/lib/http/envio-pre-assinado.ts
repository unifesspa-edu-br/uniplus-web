import { HttpEventType, type HttpEvent } from '@angular/common/http';
import type { Observer } from 'rxjs';
import { isApiOk, type ApiResult } from './api-result';
import type { ProblemDetails } from './problem-details';
import type { ProblemI18nService } from './problem-i18n.service';
import { clicarEmLinkTransitorio } from './link-transitorio';
import type { SignedUploadClient } from './signed-upload';

/**
 * O envio direto ao storage que o edital, o modelo de documento e os documentos da inscrição compartilham: a API registra
 * o arquivo pendente e devolve uma URL pré-assinada de PUT; o navegador envia os bytes direto ao
 * object store, sem passar pela API; a API confirma lendo o objeto e o sela como imutável. A
 * conferência do arquivo confirmado segue o mesmo desenho — uma URL de leitura emitida por
 * pedido, com prazo curto.
 */

/** O que a iniciação devolve para o PUT: a URL assinada, o content type que ela exige e o prazo. */
export interface DestinoPreAssinado {
  readonly urlUpload: string;
  readonly contentTypeExigido: string;
  readonly expiraEm: string;
}

/**
 * Falha do envio ao storage. `expirada` separa o caso em que repetir o mesmo PUT é inútil — a
 * assinatura da URL não volta a valer.
 */
export interface EnvioFalhou {
  readonly ok: false;
  readonly status: number;
  readonly expirada: boolean;
}

/**
 * `etag` é o `ETag` da resposta do PUT, que identifica a versão do objeto gravado; nulo quando o
 * storage não o expõe ao navegador (CORS sem `ExposeHeaders`).
 */
export type ResultadoEnvio = { readonly ok: true; readonly etag: string | null } | EnvioFalhou;

export type EnvioComEtag = { readonly ok: true; readonly etag: string } | EnvioFalhou;

export type FaseDoEnvio = 'registrando' | 'enviando' | 'confirmando';
export type ProgressoDoEnvio = (fase: FaseDoEnvio, percentual: number, arquivo?: File) => void;

export const ENDERECO_DE_ENVIO_VENCIDO =
  'O endereço de envio venceu. Tente novamente para obter um novo.';

export function falhaDoArmazenamento(falha: EnvioFalhou, problemas: ProblemI18nService) {
  const mensagem = falha.expirada ? ENDERECO_DE_ENVIO_VENCIDO : problemas.semResposta().title;
  return { ok: false as const, mensagem };
}

export function exigirEtagDoEnvio(envio: ResultadoEnvio): EnvioComEtag {
  if (!envio.ok) return envio;
  if (envio.etag === null || envio.etag === '') {
    return { ok: false, status: 0, expirada: false };
  }
  return { ok: true, etag: envio.etag };
}

/**
 * O PUT ao storage não passa pelos interceptors nem pelo contrato REST do Uni+: quem responde é o
 * object store, e ele recusa assinatura inválida com 403. `STATUS_HTTP` cataloga o que a
 * `uniplus-api` devolve, e lá 403 é falta de papel na rota — outra coisa. O nome fica local para
 * não afirmar a autorização da aplicação onde ela não está em jogo.
 */
const STATUS_ASSINATURA_RECUSADA_PELO_STORAGE = 403;

function falhaDoEnvio(erro: unknown): EnvioFalhou {
  const status = statusDe(erro);
  return { ok: false, status, expirada: status === STATUS_ASSINATURA_RECUSADA_PELO_STORAGE };
}

/**
 * Envia o arquivo direto ao storage, relatando o progresso em percentual.
 *
 * A falha chega como erro HTTP de verdade, porque o PUT não passa pelos interceptors. 403 é como o
 * storage recusa assinatura inválida — na prática, URL expirada: repetir o mesmo PUT nunca
 * funciona, e quem chama precisa recomeçar da iniciação.
 */
export function enviarAoStorage(
  upload: SignedUploadClient,
  destino: DestinoPreAssinado,
  arquivo: File,
  onProgresso: AoProgredir,
): Promise<ResultadoEnvio> {
  return new Promise<ResultadoEnvio>((resolve) => {
    upload
      .enviar(destino.urlUpload, arquivo, destino.contentTypeExigido)
      .subscribe(new AcompanhamentoDoEnvio(onProgresso, resolve));
  });
}

type AoProgredir = (percentual: number) => void;
type AoConcluir = (resultado: ResultadoEnvio) => void;

/** Acompanha o PUT: relata o progresso, guarda o `ETag` da resposta e conclui o envio. */
class AcompanhamentoDoEnvio implements Observer<HttpEvent<unknown>> {
  private etag: string | null = null;

  constructor(
    private readonly onProgresso: AoProgredir,
    private readonly concluir: AoConcluir,
  ) {}

  readonly next = (evento: HttpEvent<unknown>): void => {
    if (evento.type === HttpEventType.UploadProgress) {
      this.onProgresso(percentualDe(evento.loaded, evento.total));
    } else if (evento.type === HttpEventType.Response) {
      this.etag = evento.headers.get('ETag');
    }
  };

  readonly error = (erro: unknown): void => this.concluir(falhaDoEnvio(erro));

  readonly complete = (): void => {
    this.onProgresso(100);
    this.concluir({ ok: true, etag: this.etag });
  };
}

/** A URL pré-assinada tem TTL curto; passado o prazo, só uma nova iniciação serve. */
export function destinoExpirado(destino: Pick<DestinoPreAssinado, 'expiraEm'>): boolean {
  const expiraEm = Date.parse(destino.expiraEm);
  return Number.isNaN(expiraEm) || expiraEm <= Date.now();
}

/** Como terminou o pedido de abertura de um arquivo confirmado. */
export type DesfechoDaAbertura =
  | { readonly situacao: 'aberta' }
  | { readonly situacao: 'bloqueada' }
  | { readonly situacao: 'abandonada' }
  | { readonly situacao: 'recusada'; readonly problem: ProblemDetails };

export async function abrirAcessoComRecusa(
  pedirAcesso: () => Promise<ApiResult<{ readonly url: string }>>,
  aindaVale: () => boolean,
  texto: (problema: ProblemDetails) => string,
) {
  const resultado = await abrirAcessoEmNovaAba(pedirAcesso, aindaVale);
  return resultado.situacao === 'recusada'
    ? { recusa: texto(resultado.problem) }
    : resultado.situacao;
}

/**
 * Abre um arquivo confirmado numa aba nova, pedindo o acesso à API no clique.
 *
 * A URL assinada é credencial de acesso ao objeto: não vai para o store, não é guardada em campo
 * de componente e não vira `href` de link que fique na página — o servidor a emite por pedido
 * justamente para que o prazo comece agora e para que ela não sobreviva à ação. Sai daqui direto
 * para a aba e nada mais a retém.
 *
 * Tem de ser chamada dentro do clique: a aba nasce antes do primeiro `await`. Abri-la depois custaria
 * a ativação do usuário que o navegador exige, e o bloqueador de pop-ups recusaria a abertura
 * justamente no caminho feliz — sem erro de API para explicar por que nada aconteceu. A recusa vem
 * antes de pedir o acesso: a URL é emitida por requisição, com o prazo correndo a partir dela, e
 * pedir uma que não será usada é o que o endpoint sob demanda existe para evitar.
 *
 * A chamada a `window.open` fica sem `noopener`, de propósito: com ele devolve `null` por
 * especificação, e a referência é a que leva a aba ao endereço quando ele chegar.
 *
 * @param aindaVale se a tela ainda trata do mesmo processo quando o acesso chega; abrir depois de
 *   o editor passar a outro mostraria o arquivo de um processo que já saiu da tela.
 */
export async function abrirAcessoEmNovaAba(
  pedirAcesso: () => Promise<ApiResult<{ readonly url: string }>>,
  aindaVale: () => boolean,
): Promise<DesfechoDaAbertura> {
  const aba = window.open('', '_blank');
  if (aba === null) return { situacao: 'bloqueada' };

  try {
    return await levarAbaAoAcesso(aba, pedirAcesso, aindaVale);
  } catch (erro) {
    aba.close();
    throw erro;
  }
}

async function levarAbaAoAcesso(
  aba: Window,
  pedirAcesso: () => Promise<ApiResult<{ readonly url: string }>>,
  aindaVale: () => boolean,
): Promise<DesfechoDaAbertura> {
  const resultado = await pedirAcesso();
  if (!aindaVale()) return fecharAba(aba, { situacao: 'abandonada' });
  if (!isApiOk(resultado)) {
    return fecharAba(aba, { situacao: 'recusada', problem: resultado.problem });
  }
  navegarSemOpener(aba, resultado.data.url);
  return { situacao: 'aberta' };
}

function fecharAba(aba: Window, desfecho: DesfechoDaAbertura): DesfechoDaAbertura {
  aba.close();
  return desfecho;
}

/**
 * Zera o `opener` antes de navegar: a aba passa a carregar um endereço assinado do storage, fora
 * do controle da aplicação, e não deve alcançar esta janela pelo `window.opener`.
 */
function navegarSemOpener(aba: Window, url: string): void {
  aba.opener = null;
  aba.location.href = url;
}

/** Como terminou o pedido de download de um arquivo confirmado. */
export type DesfechoDoDownload =
  | { readonly situacao: 'iniciado' }
  | { readonly situacao: 'recusado'; readonly problem: ProblemDetails };

/**
 * Leva a janela até a URL assinada. A resposta de sucesso traz `Content-Disposition: attachment`
 * com o nome do arquivo, e o navegador baixa sem sair da página. O link existe só durante o clique e
 * não envia `Referer`: o endereço da tela não tem o que fazer no armazenamento.
 */
function navegarAoDownload(url: string): void {
  clicarEmLinkTransitorio(url, (link) => (link.rel = 'noreferrer'));
}

/**
 * Baixa um arquivo confirmado pedindo o acesso à API no clique. Pelo mesmo motivo de
 * `abrirAcessoEmNovaAba`, a URL é credencial: vive só nesta chamada e nada a retém.
 *
 * Quem responde ao download é o armazenamento, e a página não fica sabendo da resposta. Se ele
 * recusar ou não responder, a janela sai da tela para a página de erro. É aceito: a URL é emitida no
 * clique e usada em seguida, dentro do prazo da assinatura, e só um armazenamento fora do ar a
 * recusaria, situação em que o envio da inscrição também não teria como prosseguir.
 */
export async function baixarPeloAcesso(
  pedirAcesso: () => Promise<ApiResult<{ readonly url: string }>>,
  navegar: (url: string) => void = navegarAoDownload,
): Promise<DesfechoDoDownload> {
  const resultado = await pedirAcesso();
  if (!isApiOk(resultado)) return { situacao: 'recusado', problem: resultado.problem };
  navegar(resultado.data.url);
  return { situacao: 'iniciado' };
}

function percentualDe(loaded: number, total: number | undefined): number {
  if (total === undefined || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((loaded / total) * 100)));
}

function statusDe(erro: unknown): number {
  if (typeof erro === 'object' && erro !== null && 'status' in erro) {
    const status = (erro as { status: unknown }).status;
    return typeof status === 'number' ? status : 0;
  }
  return 0;
}
