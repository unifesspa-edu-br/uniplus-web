import type { Page, Route } from '@playwright/test';
import {
  ARMAZENAMENTO,
  documentoConfirmadoDoEnvio,
  idDoDocumentoEnviado,
  iniciacaoDoEnvio,
} from '../fixtures/envio-de-anexos';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { responderCom } from './responder';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
  'access-control-expose-headers': 'ETag',
};

/** A rota do processo e a da fase, por onde vão os arquivos do item de uma fase. */
const ROTA_DOS_DOCUMENTOS = new RegExp(
  `/api/selecao/processos-seletivos/${PROCESSO_ID}(/fases/[^/]+)?/documentos-a-publicar(/[^?]*)?(\\?.*)?$`,
);
const ROTA_DA_LISTA = new RegExp(`/api/selecao/processos-seletivos/${PROCESSO_ID}/edital/anexos$`);
const ROTA_DO_ARMAZENAMENTO = `${ARMAZENAMENTO}/anexos/*`;
const TIPO_DA_LISTA = 'application/vnd.uniplus.anexo-do-edital.v1+json';

interface PedidoDeIniciacao {
  readonly nomeArquivo: string;
  readonly tipoDeMidia: string;
  readonly finalidade?: string;
}

/** O PUT que o storage recebeu: de qual arquivo e com qual content type. */
export interface BytesRecebidos {
  readonly nomeArquivo: string;
  readonly contentType: string;
}

/**
 * Os três passos do envio de um anexo (iniciação, PUT na URL assinada, confirmação), respondidos
 * sem API nem storage, e o registro do que cada passo recebeu, na ordem em que chegou.
 *
 * Instale depois de `mockarProcesso`: a leitura da lista de documentos cai nele (`fallback`), e
 * só os POSTs de iniciação e confirmação são daqui.
 */
export class EnvioDeAnexosMockado {
  readonly iniciados: string[] = [];
  /** O caminho de cada iniciação, que diz se o arquivo foi pela fase ou pelo processo. */
  readonly rotasIniciadas: string[] = [];
  readonly recebidos: BytesRecebidos[] = [];
  readonly confirmados: string[] = [];

  recusarVerificacao = false;
  falharLeitura = false;
  readonly retirados: string[] = [];
  lista: {
    documentoId: string;
    nome: string;
    ordem: number;
    nomeArquivo: string;
    formato: { codigo: string; rotulo: string };
    situacao: { codigo: string; rotulo: string };
  }[] = [];
  private readonly documentosConfirmados = new Set<string>();
  private readonly pedidos = new Map<string, PedidoDeIniciacao>();

  async instalar(page: Page): Promise<void> {
    await page.route(ROTA_DA_LISTA, (route) => this.atenderLista(route));
    await page.route(ROTA_DOS_DOCUMENTOS, (route) => this.atenderApi(route));
    await page.route(ROTA_DO_ARMAZENAMENTO, (route) => this.atenderStorage(route));
  }

  private async atenderApi(route: Route): Promise<void> {
    const requisicao = route.request();
    const caminho = new URL(requisicao.url()).pathname;
    const metodo = requisicao.method();
    if (metodo === 'OPTIONS')
      return void (await route.fulfill({ status: 204, headers: CABECALHOS }));
    if (metodo === 'DELETE') return this.retirar(route, idDoCaminho(caminho, 1));
    if (metodo === 'GET' && this.confirmados.length > 0) return this.listar(route);
    if (metodo !== 'POST') return route.fallback();
    if (caminho.endsWith('/confirmacao')) return this.confirmar(route, idDoCaminho(caminho, 2));
    return this.iniciar(route);
  }

  private async atenderLista(route: Route): Promise<void> {
    const metodo = route.request().method();
    if (metodo === 'OPTIONS')
      return void (await route.fulfill({ status: 204, headers: CABECALHOS }));
    if (metodo === 'GET' && this.falharLeitura)
      return void (await route.fulfill({ status: 503, headers: CABECALHOS }));
    if (metodo === 'GET') return this.lerLista(route);
    if (metodo === 'PUT') this.guardarLista(route);
    await responderCom(route, this.lista, CABECALHOS);
  }

  private async lerLista(route: Route): Promise<void> {
    const aceitos = route.request().headers()['accept'] ?? '';
    if (!aceitos.includes(TIPO_DA_LISTA))
      return void (await route.fulfill({ status: 406, headers: CABECALHOS }));
    await route.fulfill({
      status: 200,
      contentType: TIPO_DA_LISTA,
      headers: CABECALHOS,
      body: JSON.stringify(this.lista),
    });
  }

  private guardarLista(route: Route): void {
    const corpo = route.request().postDataJSON() as {
      anexos: { documentoId: string; nome: string }[];
    };
    this.lista = corpo.anexos.flatMap((item, ordem) => {
      const anterior = this.lista.find((a) => a.documentoId === item.documentoId);
      return anterior ? [{ ...anterior, ...item, ordem }] : [];
    });
  }

  private adicionarNaLista(id: string, pedido: PedidoDeIniciacao): void {
    const formato = pedido.nomeArquivo.split('.').at(-1)?.toUpperCase() ?? '';
    const situacao = this.recusarVerificacao ? 'RECUSADO' : 'CONFIRMADO';
    this.lista.push({
      documentoId: id,
      nome: pedido.nomeArquivo,
      ordem: this.lista.length,
      nomeArquivo: pedido.nomeArquivo,
      formato: { codigo: formato, rotulo: formato },
      situacao: { codigo: situacao, rotulo: situacao === 'CONFIRMADO' ? 'Confirmado' : 'Recusado' },
    });
  }

  private async retirar(route: Route, id: string): Promise<void> {
    this.retirados.push(id);
    this.lista = this.lista.filter((item) => item.documentoId !== id);
    this.documentosConfirmados.delete(id);
    await route.fulfill({ status: 204, headers: CABECALHOS });
  }

  private async iniciar(route: Route): Promise<void> {
    const pedido = route.request().postDataJSON() as PedidoDeIniciacao;
    const id = idDoDocumentoEnviado(this.pedidos.size);
    this.pedidos.set(id, pedido);
    this.iniciados.push(pedido.nomeArquivo);
    this.rotasIniciadas.push(new URL(route.request().url()).pathname);
    await responderCom(route, iniciacaoDoEnvio(id, pedido.tipoDeMidia), CABECALHOS);
  }

  private async confirmar(route: Route, id: string): Promise<void> {
    const pedido = this.pedidos.get(id);
    if (pedido === undefined) {
      await route.fulfill({ status: 404, headers: CABECALHOS });
      return;
    }
    this.confirmados.push(pedido.nomeArquivo);
    this.documentosConfirmados.add(id);
    this.adicionarNaLista(id, pedido);
    await responderCom(route, this.documentoEmVerificacao(id, pedido), CABECALHOS);
  }

  private documentoDoEnvio(id: string, pedido: PedidoDeIniciacao) {
    return documentoConfirmadoDoEnvio(
      id,
      pedido.nomeArquivo,
      pedido.tipoDeMidia,
      // A iniciação pela fase não informa a finalidade: ali só se envia documento de ato.
      pedido.finalidade ?? 'DOCUMENTO_DE_ATO',
    );
  }

  private documentoEmVerificacao(id: string, pedido: PedidoDeIniciacao) {
    return {
      ...this.documentoDoEnvio(id, pedido),
      status: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
      mensagem: 'Arquivo em verificação.',
      confirmadoEm: null,
      hashSha256: null,
    };
  }

  private async listar(route: Route): Promise<void> {
    const finalidade = new URL(route.request().url()).searchParams.get('finalidade');
    const documentos = [...this.pedidos.entries()]
      .filter(([id]) => this.documentosConfirmados.has(id))
      .map(([id, pedido]) => this.documentoConsultado(id, pedido))
      .filter((documento) => finalidade === null || documento.finalidade === finalidade);
    await responderCom(route, documentos, CABECALHOS);
  }

  private documentoConsultado(id: string, pedido: PedidoDeIniciacao) {
    const documento = this.documentoDoEnvio(id, pedido);
    return this.recusarVerificacao
      ? {
          ...documento,
          status: { codigo: 'RECUSADO', rotulo: 'Recusado' },
          mensagem: 'Este arquivo não passou na verificação de segurança.',
          motivoDaRecusa: 'NAO_PASSOU_NA_VERIFICACAO_DE_SEGURANCA',
          confirmadoEm: null,
          hashSha256: null,
        }
      : documento;
  }

  private async atenderStorage(route: Route): Promise<void> {
    const requisicao = route.request();
    const pedido = this.pedidos.get(idDoCaminho(new URL(requisicao.url()).pathname, 1));
    if (requisicao.method() === 'PUT' && pedido !== undefined) {
      const contentType = requisicao.headers()['content-type'] ?? '';
      this.recebidos.push({ nomeArquivo: pedido.nomeArquivo, contentType });
      await route.fulfill({ status: 200, headers: { ...CABECALHOS, etag: '"etag-do-anexo"' } });
      return;
    }
    await route.fulfill({
      status: requisicao.method() === 'OPTIONS' ? 204 : 404,
      headers: CABECALHOS,
    });
  }
}

/** O segmento do caminho que identifica o documento, contado do fim. */
function idDoCaminho(caminho: string, posicaoDoFim: number): string {
  return caminho.split('/').at(-posicaoDoFim) ?? '';
}
