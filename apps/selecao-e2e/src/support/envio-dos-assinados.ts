import type { Page, Route } from '@playwright/test';
import { DO_DOCUMENTO, documentoPronto, responder, rotear } from './api-do-resultado';

const ARMAZENAMENTO = 'https://armazenamento.exemplo/envio';
const CONFIRMADO_EM = '2027-01-26T13:05:00Z';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'PUT, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-expose-headers': 'ETag',
};

export const RECUSA = 'Não foi possível receber este arquivo.';
export const MOTIVO = 'O arquivo não corresponde à parte indicada.';
const PROBLEMA = {
  type: 'about:blank',
  title: RECUSA,
  status: 422,
  code: 'arquivo_recusado',
  traceId: 'teste',
};

export const RECUSA_DA_CONFIRMACAO = 'Somente um documento pendente pode ser confirmado.';
const PROBLEMA_DA_CONFIRMACAO = {
  ...PROBLEMA,
  title: RECUSA_DA_CONFIRMACAO,
  code: 'uniplus.selecao.documento_a_publicar.status_invalido_para_confirmacao',
};

export const pdfAssinado = (name: string) => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.7'),
});

type Codigo = 'PENDENTE' | 'EM_VERIFICACAO' | 'CONFIRMADO' | 'RECUSADO';
const ROTULOS: Record<Codigo, string> = {
  PENDENTE: 'Pendente',
  EM_VERIFICACAO: 'Em verificação',
  CONFIRMADO: 'Confirmado',
  RECUSADO: 'Recusado',
};

/** O documento que recebe os assinados. */
export interface DocumentoComAssinados {
  /** O endereço dele, como expressão regular. */
  readonly caminho: string;
  /** Como a API o devolve antes de qualquer envio. */
  readonly base: () => { readonly arquivos: readonly { readonly parte: number }[] };
}

const DA_CLASSIFICACAO: DocumentoComAssinados = { caminho: DO_DOCUMENTO, base: documentoPronto };

export class AssinadosSimulados {
  readonly recusarEnvio = new Set<number>();
  /** O problema com que um envio marcado em `recusarEnvio` é recusado. */
  problemaDoEnvio = PROBLEMA;
  readonly recusarConfirmacao = new Set<number>();
  readonly recusarVerificacao = new Set<number>();
  readonly enviados: string[] = [];
  private readonly ultimos = new Map<number, { id: string; codigo: Codigo }>();
  private readonly confirmados = new Map<number, string>();

  constructor(private readonly documento = DA_CLASSIFICACAO) {}

  /** A parte que já tinha um assinado confirmado quando a tela abriu. */
  jaConfirmado(parte: number): void {
    const id = `assinado-${parte}-anterior`;
    this.ultimos.set(parte, { id, codigo: 'CONFIRMADO' });
    this.confirmados.set(parte, id);
  }

  async instalar(page: Page): Promise<void> {
    const { caminho, base } = this.documento;
    await rotear(page, caminho, (route) => responder(route, this.consultar()));
    for (const { parte } of base().arquivos) await this.instalarParte(page, parte);
    await page.route(`${ARMAZENAMENTO}/*`, (route) => this.armazenar(route));
  }

  private async instalarParte(page: Page, parte: number): Promise<void> {
    const caminho = `${this.documento.caminho}/arquivos/arquivo-${parte}/assinado`;
    await rotear(page, caminho, (route) => this.iniciar(route, parte));
    await rotear(page, `${caminho}/[^/]+/confirmacao`, (route) => this.confirmar(route, parte));
  }

  private async iniciar(route: Route, parte: number): Promise<void> {
    if (route.request().method() === 'OPTIONS') return responder(route, null);
    if (this.recusarEnvio.delete(parte)) return responder(route, this.problemaDoEnvio, 422);
    const id = `assinado-${parte}-${this.enviados.length + 1}`;
    this.enviados.push(id);
    this.ultimos.set(parte, { id, codigo: 'PENDENTE' });
    const destino = { urlUpload: `${ARMAZENAMENTO}/${id}`, contentTypeExigido: 'application/pdf' };
    await responder(route, { id, ...destino, expiraEm: '2099-01-01T00:00:00Z' }, 201);
  }

  private async armazenar(route: Route): Promise<void> {
    const status = route.request().method() === 'OPTIONS' ? 204 : 200;
    await route.fulfill({ status, headers: { ...CORS, etag: '"etag-do-assinado"' } });
  }

  private async confirmar(route: Route, parte: number): Promise<void> {
    if (route.request().method() === 'OPTIONS') return responder(route, null);
    if (this.recusarConfirmacao.delete(parte))
      return responder(route, PROBLEMA_DA_CONFIRMACAO, 422);
    const id = this.ultimos.get(parte)?.id ?? '';
    const recusado = this.recusarVerificacao.delete(parte);
    this.ultimos.set(parte, { id, codigo: recusado ? 'RECUSADO' : 'CONFIRMADO' });
    if (!recusado) this.confirmados.set(parte, id);
    await responder(route, this.assinado(id, 'EM_VERIFICACAO'));
  }

  /** O documento com a situação de cada assinado neste momento. */
  consultar() {
    const documento = this.documento.base();
    const arquivos = documento.arquivos.map((arquivo) => ({
      ...arquivo,
      ...this.daParte(arquivo.parte),
    }));
    return { ...documento, arquivos };
  }

  private daParte(parte: number) {
    const ultimo = this.ultimos.get(parte);
    const confirmado = this.confirmados.get(parte);
    return {
      assinado: ultimo === undefined ? null : this.assinado(ultimo.id, ultimo.codigo),
      assinadoConfirmado:
        confirmado === undefined ? null : { id: confirmado, confirmadoEm: CONFIRMADO_EM },
    };
  }

  private assinado(id: string, codigo: Codigo) {
    return {
      id,
      situacao: { codigo, rotulo: ROTULOS[codigo] },
      motivoDaRecusa: codigo === 'RECUSADO' ? MOTIVO : null,
      mensagem: codigo === 'RECUSADO' ? 'Baixe e assine novamente o arquivo desta parte.' : null,
      criadoEm: '2027-01-26T13:00:00Z',
      confirmadoEm: codigo === 'CONFIRMADO' ? CONFIRMADO_EM : null,
    };
  }
}

export async function comAssinadosSimulados(page: Page): Promise<AssinadosSimulados> {
  const assinados = new AssinadosSimulados();
  await assinados.instalar(page);
  await page.reload();
  return assinados;
}
