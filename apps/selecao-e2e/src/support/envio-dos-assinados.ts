import type { Page, Route } from '@playwright/test';
import {
  ARQUIVOS_GERADOS,
  DO_DOCUMENTO,
  documentoPronto,
  responder,
  rotear,
} from './api-do-resultado';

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

export class AssinadosSimulados {
  readonly recusarEnvio = new Set<number>();
  readonly recusarVerificacao = new Set<number>();
  readonly enviados: string[] = [];
  private readonly ultimos = new Map<number, { id: string; codigo: Codigo }>();
  private readonly confirmados = new Map<number, string>();

  async instalar(page: Page): Promise<void> {
    await rotear(page, DO_DOCUMENTO, (route) => responder(route, this.consultar()));
    for (const indice of ARQUIVOS_GERADOS.keys()) await this.instalarParte(page, indice + 1);
    await page.route(`${ARMAZENAMENTO}/*`, (route) => this.armazenar(route));
  }

  private async instalarParte(page: Page, parte: number): Promise<void> {
    const caminho = `${DO_DOCUMENTO}/arquivos/arquivo-${parte}/assinado`;
    await rotear(page, caminho, (route) => this.iniciar(route, parte));
    await rotear(page, `${caminho}/[^/]+/confirmacao`, (route) => this.confirmar(route, parte));
  }

  private async iniciar(route: Route, parte: number): Promise<void> {
    if (route.request().method() === 'OPTIONS') return responder(route, null);
    if (this.recusarEnvio.delete(parte)) return responder(route, PROBLEMA, 422);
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
    const id = this.ultimos.get(parte)?.id ?? '';
    const recusado = this.recusarVerificacao.delete(parte);
    this.ultimos.set(parte, { id, codigo: recusado ? 'RECUSADO' : 'CONFIRMADO' });
    if (!recusado) this.confirmados.set(parte, id);
    await responder(route, this.assinado(id, 'EM_VERIFICACAO'));
  }

  private consultar() {
    const documento = documentoPronto();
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
