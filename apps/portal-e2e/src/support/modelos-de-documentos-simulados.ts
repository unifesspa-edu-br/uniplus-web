import { expect, type Page } from '@playwright/test';
import { simularServicos } from './servicos-simulados-sem-login';

export const modelos = [
  {
    nome: 'Declaração de renda familiar',
    descricao: 'Modelo para preencher.',
    tipoDeDocumento: 'Comprovante de renda',
    codigoDoTipoDeDocumento: 'COMPROVANTE_RENDA',
    arquivos: [
      { formato: 'PDF', tamanhoEmBytes: 122880, endereco: 'https://acervo.exemplo/declaracao.pdf' },
      {
        formato: 'DOCX',
        tamanhoEmBytes: 46080,
        endereco: 'https://acervo.exemplo/declaracao.docx',
      },
    ],
  },
];

export const modeloSomentePdf = {
  nome: 'Termo de matrícula',
  descricao: 'Modelo de termo.',
  tipoDeDocumento: 'Comprovante de matrícula',
  codigoDoTipoDeDocumento: 'COMPROVANTE_MATRICULA',
  arquivos: [{ formato: 'PDF', tamanhoEmBytes: 836, endereco: 'https://acervo.exemplo/termo.pdf' }],
};

export const textoDoLinkPdf = 'Baixar PDF — Declaração de renda familiar';
export const textoDoLinkDocx = 'Baixar DOCX — Declaração de renda familiar';
export const textoDeVazio = 'Ainda não há modelos de documentos disponíveis';
export const textoDeFalha = 'O servidor não está respondendo no momento';
const cabecalhos = { 'access-control-allow-origin': '*' };

export async function simularModelosDeDocumentos(
  page: Page,
  status: number,
  resposta: unknown,
  espera: Promise<void> = Promise.resolve(),
): Promise<void> {
  await simularServicos(page);
  await simularAcervo(page);
  await page.route('**/api/configuracao/modelos-documento', async (route) => {
    expect(route.request().headers()['authorization']).toBeUndefined();
    await espera;
    await route.fulfill({ status, json: resposta, headers: cabecalhos });
  });
}

async function simularAcervo(page: Page): Promise<void> {
  await page.route('https://acervo.exemplo/**', (route) => {
    const nome = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({
      body: 'Arquivo fictício',
      headers: { ...cabecalhos, 'content-disposition': `attachment; filename="${nome}"` },
    });
  });
}
