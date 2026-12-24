import { expect, type Locator, type Page } from '@playwright/test';
import {
  chamarApi,
  ESPERA_DA_VERIFICACAO_MS,
  OPERADOR_DO_ROTEIRO,
  PDF_MINIMO,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
} from '@uniplus/shared-e2e';
import { conferirStatus, hojeEmBelem } from '../fixtures/retificacao-da-api';

export const TIPO_AVULSO = { codigo: 'COMUNICADO_DE_TESTE', nome: 'Comunicado de teste' };

export function arquivoPdf(nome: string) {
  return { name: nome, mimeType: 'application/pdf', buffer: PDF_MINIMO };
}

/** Espera o fim da verificação de cada arquivo da lista, e não só o fim do envio. */
export async function conferirArquivosVerificados(
  pagina: Page,
  nomeDaLista: string,
  quantidade: number,
): Promise<void> {
  const concluidos = listaDeArquivos(pagina, nomeDaLista).locator('.uni-uploader__item.is-success');
  await expect(concluidos).toHaveCount(quantidade, { timeout: ESPERA_DA_VERIFICACAO_MS });
}

export function listaDeArquivos(pagina: Page, nomeDaLista: string): Locator {
  return pagina.getByRole('list', { name: `Arquivos: ${nomeDaLista}`, exact: true });
}

export interface PedidosDoEnvio {
  /** Quantas vezes a tela pediu à API um endereço de envio. */
  enderecosPedidos: number;
  /** Quantas vezes a tela tentou mandar os bytes ao armazenamento. */
  tentativasNoArmazenamento: number;
}

/**
 * Derruba a primeira remessa de bytes ao armazenamento, como uma queda de rede. As seguintes
 * seguem para o armazenamento de verdade.
 */
export async function derrubarOPrimeiroEnvio(pagina: Page): Promise<PedidosDoEnvio> {
  const pedidos = { enderecosPedidos: 0, tentativasNoArmazenamento: 0 };
  contarEnderecosPedidos(pagina, pedidos);
  await pagina.route(
    (url) => url.searchParams.has('X-Amz-Signature'),
    async (rota) => {
      if (rota.request().method() !== 'PUT') return rota.fallback();
      pedidos.tentativasNoArmazenamento += 1;
      if (pedidos.tentativasNoArmazenamento === 1) return rota.abort('failed');
      return rota.fallback();
    },
  );
  return pedidos;
}

function contarEnderecosPedidos(pagina: Page, pedidos: PedidosDoEnvio): void {
  pagina.on('request', (pedido) => {
    const caminho = new URL(pedido.url()).pathname;
    if (pedido.method() === 'POST' && caminho.endsWith('/documentos-a-publicar'))
      pedidos.enderecosPedidos += 1;
  });
}

export async function garantirTipoDeAtoAvulso(): Promise<void> {
  const resposta = await chamarApi(
    OPERADOR_DO_ROTEIRO,
    'POST',
    '/api/publicacoes/admin/tipos-ato',
    { corpo: declaracaoDoTipoAvulso() },
  );
  const corpo = resposta.corpo as { code?: unknown } | null;
  if (resposta.status === 409 && corpo?.code === 'uniplus.publicacoes.tipo_ato.vigencia_sobreposta')
    return;
  conferirStatus(resposta, 201);
}

function declaracaoDoTipoAvulso() {
  return {
    ...TIPO_AVULSO,
    congelaConfiguracao: false,
    unicoPorObjeto: false,
    efeitoIrreversivel: false,
    ehResultado: false,
    publicavelComoAvulso: true,
    exigeAtoCorrigido: false,
    vigenciaInicio: '2026-01-01',
    vigenciaFim: null,
    baseLegal: null,
  };
}

function formularioDePublicacao(pagina: Page): Locator {
  return pagina.getByRole('dialog', { name: 'Formulário de publicação de documento' });
}

export async function abrirPublicacaoDeDocumento(pagina: Page): Promise<void> {
  const publicar = pagina.getByRole('button', { name: 'Publicar documento', exact: true });
  await expect(publicar).toBeEnabled({ timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS });
  await publicar.click();
  await expect(formularioDePublicacao(pagina)).toBeVisible();
}

export async function preencherIdentificacao(pagina: Page, numero: string): Promise<void> {
  await pagina.locator('#pub-tipo').selectOption(TIPO_AVULSO.codigo);
  await pagina.locator('#pub-numero').fill(numero);
  await pagina.locator('#pub-data').fill(hojeEmBelem());
  await pagina.locator('#pub-assinante').fill('Betina Marina Valentina das Neves');
}

export async function confirmarPublicacao(pagina: Page): Promise<void> {
  await formularioDePublicacao(pagina)
    .getByRole('button', { name: 'Publicar', exact: true })
    .click();
  await pagina
    .getByRole('dialog', { name: 'Publicar o documento?' })
    .getByRole('button', { name: 'Publicar', exact: true })
    .click();
}

export async function conferirDocumentoNaLista(pagina: Page, numero: string): Promise<void> {
  const publicados = pagina.getByRole('table', { name: /^Documentos publicados pelo processo/ });
  const linha = publicados.getByRole('row', {
    name: new RegExp(`^${TIPO_AVULSO.nome} nº ${numero} `),
  });
  await expect(linha).toBeVisible({ timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS });
}
