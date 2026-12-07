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

export const textoDoLinkPdf = 'Baixar Declaração de renda familiar (PDF, 120 KB)';
export const textoDoLinkDocx = 'Baixar Declaração de renda familiar (DOCX, 45 KB)';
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
  await page.route('**/api/configuracao/modelos-documento', async (route) => {
    expect(route.request().headers()['authorization']).toBeUndefined();
    await espera;
    await route.fulfill({ status, json: resposta, headers: cabecalhos });
  });
}
