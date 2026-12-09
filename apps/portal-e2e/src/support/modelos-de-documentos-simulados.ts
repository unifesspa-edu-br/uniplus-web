import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { expect, type Page, type Route } from '@playwright/test';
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
  await registrarRotaDeModelos(page, { status, resposta, espera }, (rota) => {
    expect(rota.request().headers()['authorization']).toBeUndefined();
  });
}

export async function registrarRotaDeModelos(
  page: Page,
  opcoes: { status: number; resposta: unknown; espera?: Promise<void> },
  conferirPedido?: (rota: Route) => void,
): Promise<void> {
  await page.route('**/api/configuracao/modelos-documento', async (route) => {
    conferirPedido?.(route);
    await opcoes.espera;
    await route.fulfill({ status: opcoes.status, json: opcoes.resposta, headers: cabecalhos });
  });
}

function servirArquivo(pedido: IncomingMessage, resposta: ServerResponse): void {
  const nome = pedido.url?.slice(1) ?? '';
  const tipo = nome.endsWith('.pdf')
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  resposta.writeHead(200, {
    'content-type': tipo,
    'content-disposition': `attachment; filename="${nome}"`,
  });
  resposta.end('Arquivo de teste');
}

async function encerrarServidor(servidor: Server): Promise<void> {
  servidor.closeAllConnections();
  await new Promise<void>((resolver, rejeitar) =>
    servidor.close((erro) => (erro ? rejeitar(erro) : resolver())),
  );
}

// O WebKit só inicia o download quando o arquivo vem de um servidor HTTP de verdade.
export async function comAcervoDeArquivos(
  usar: (enderecoDoAcervo: string) => Promise<void>,
): Promise<void> {
  const servidor = createServer(servirArquivo).listen(0, '127.0.0.1');
  try {
    await once(servidor, 'listening');
    const { port } = servidor.address() as AddressInfo;
    await usar(`http://127.0.0.1:${port}`);
  } finally {
    await encerrarServidor(servidor);
  }
}
