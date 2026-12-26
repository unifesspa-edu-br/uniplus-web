import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  criarProcessoComDocumentosNaInscricao,
  PDF_MINIMO,
  prepararSeletorDeArquivo,
  type DocumentoExigidoAjustado,
} from '@uniplus/shared-e2e';
import { conferirBotaoDeAnexar } from '../support/botao-de-anexar';
import { conferirCardSemCorteHorizontal } from '../support/conferencias-dos-cartoes';
import {
  avancarComTabAte,
  conferirAcessibilidadeELargura,
} from '../support/formulario-da-convocacao-na-tela';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA } from '../support/personas-do-comprovante-de-residencia';
import {
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';

const RESIDENCIA = 'Comprovante de residência';
const NASCIMENTO = 'Certidão de nascimento';
const CASAMENTO = 'Certidão de casamento';
const TITULO_DO_CONJUNTO = /^Envie um dos documentos abaixo, à sua escolha:\s*Obrigatório$/;
/** 320 px de largura; com 256 px de altura, é a tela de 1280 × 1024 ampliada a 400%. */
const TELAS_ESTREITAS = [
  { width: 320, height: 720 },
  { width: 320, height: 256 },
];
const TELA_LARGA = { width: 1280, height: 720 };

const exigido = (codigoDoTipo: string, conjunto?: string): DocumentoExigidoAjustado => ({
  codigoDoTipo,
  faseCodigo: 'INSCRICAO',
  formularioCodigo: 'INSCRICAO',
  conjuntoEmQueBastaUm: conjunto,
});

let processoId: string;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E cartões de documento',
    identificador: 'e2e-cartoes-de-documento',
    documentos: [
      exigido('COMPROVANTE_RESIDENCIA'),
      exigido('CERTIDAO_NASCIMENTO', 'certidao'),
      exigido('CERTIDAO_CASAMENTO', 'certidao'),
    ],
  });
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
test.describe.configure({ mode: 'serial', retries: 0 });

const cartao = (page: Page, documento: string): Locator =>
  page.locator('insc-documentos-da-inscricao li.lista-de-documentos__item').filter({
    has: page.getByRole('heading', { level: 4, name: new RegExp(`^${documento}`) }),
  });
const botaoDoCartao = (page: Page, documento: string): Locator =>
  cartao(page, documento).locator('button.uni-uploader__drop');
const noCartao = (page: Page, documento: string, texto: string): Locator =>
  cartao(page, documento).getByText(texto, { exact: true });

async function abrirNosDocumentos(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
  await preencherDadosDoCandidato(page, REGINA, false);
  await preencherEtapasDaInscricao(page, true);
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
  await expect(page.getByText('Rascunho salvo.', { exact: true }).first()).toBeAttached();
  await page.reload();
  await irParaSecao(page, 'Documentos');
}

async function conferirObrigatoriedadeESituacao(page: Page): Promise<void> {
  await expect(page.getByRole('list', { name: TITULO_DO_CONJUNTO })).toBeVisible();
  for (const opcao of [NASCIMENTO, CASAMENTO]) {
    await expect(noCartao(page, opcao, 'Uma das opções')).toHaveCount(1);
    await expect(noCartao(page, opcao, 'Obrigatório')).toHaveCount(0);
  }
  await expect(noCartao(page, RESIDENCIA, 'Obrigatório')).toHaveCount(1);
  await expect(noCartao(page, RESIDENCIA, 'Pendente')).toHaveCount(1);
}

async function conferirTelasEstreitas(page: Page): Promise<void> {
  for (const tela of TELAS_ESTREITAS) {
    await page.setViewportSize(tela);
    await conferirAcessibilidadeELargura(page);
    await conferirCardSemCorteHorizontal(
      page,
      page.locator('insc-documentos-da-inscricao'),
      'ul.lista-de-documentos, .estrutura-dos-documentos__grupo > p',
    );
  }
  await page.setViewportSize(TELAS_ESTREITAS[0]);
}

async function acionarPeloTeclado(page: Page, botao: Locator): Promise<void> {
  await avancarComTabAte(page, botao);
  await page.keyboard.press('Enter');
}

async function anexarPeloTeclado(page: Page, documento: string): Promise<void> {
  const seletor = prepararSeletorDeArquivo(page);
  await acionarPeloTeclado(page, botaoDoCartao(page, documento));
  await (
    await seletor
  ).setFiles({ name: 'comprovante.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO });
}

async function soltarArquivo(page: Page, alvo: Locator): Promise<void> {
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const transferencia = new DataTransfer();
    const arquivo = new File([new Uint8Array(bytes)], 'certidao.pdf', { type: 'application/pdf' });
    transferencia.items.add(arquivo);
    return transferencia;
  }, Array.from(PDF_MINIMO));
  await alvo.dispatchEvent('dragover', { dataTransfer });
  await alvo.dispatchEvent('drop', { dataTransfer });
}

async function conferirEnviadoUmaVez(page: Page, documento: string): Promise<void> {
  await expect(cartao(page, documento).locator('.uni-uploader__item.is-success')).toHaveCount(1, {
    timeout: 60_000,
  });
  await expect(noCartao(page, documento, 'Enviado')).toHaveCount(1, { timeout: 60_000 });
  await expect(noCartao(page, documento, 'Pendente')).toHaveCount(0);
  await expect(cartao(page, documento)).not.toContainText('Satisfeita');
}

/** A opção que o conjunto já atendido dispensa continua aceitando arquivo. */
async function conferirDispensada(page: Page, documento: string): Promise<void> {
  await expect(noCartao(page, documento, 'Não é preciso enviar')).toHaveCount(1, {
    timeout: 60_000,
  });
  await expect(noCartao(page, documento, 'Pendente')).toHaveCount(0);
  await expect(botaoDoCartao(page, documento)).toBeEnabled();
}

async function removerPeloTeclado(page: Page, documento: string): Promise<void> {
  const remover = cartao(page, documento).getByRole('button', { name: /^Remover / });
  await acionarPeloTeclado(page, remover);
  await expect(remover).toHaveCount(0, { timeout: 60_000 });
}

async function conferirPendentes(page: Page, documentos: readonly string[]): Promise<void> {
  for (const documento of documentos) {
    await expect(noCartao(page, documento, 'Pendente')).toHaveCount(1, { timeout: 60_000 });
    await expect(noCartao(page, documento, 'Não é preciso enviar')).toHaveCount(0);
  }
}

test('os cartões cabem em 320 px, anexam pelo teclado e dizem o que o conjunto dispensa', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await abrirNosDocumentos(page);

  await test.step('Conferir os cartões e anexar pelo teclado em tela estreita', async () => {
    await page.setViewportSize(TELAS_ESTREITAS[0]);
    await conferirObrigatoriedadeESituacao(page);
    await conferirTelasEstreitas(page);
    await conferirBotaoDeAnexar(
      botaoDoCartao(page, RESIDENCIA),
      new RegExp(`^Enviar ${RESIDENCIA}.*Anexar arquivo`),
    );
    await anexarPeloTeclado(page, RESIDENCIA);
    await conferirEnviadoUmaVez(page, RESIDENCIA);
    await conferirTelasEstreitas(page);
  });

  await test.step('Soltar um arquivo na área de arrastar em tela larga', async () => {
    await page.setViewportSize(TELA_LARGA);
    const area = botaoDoCartao(page, CASAMENTO);
    await expect(area).toHaveAccessibleName(/Arraste arquivos aqui/);
    await expect(area).not.toHaveAccessibleName(/Anexar arquivo/);
    await soltarArquivo(page, area);
    await conferirEnviadoUmaVez(page, CASAMENTO);
  });

  await test.step('Dispensar a outra opção do conjunto atendido', async () => {
    await page.setViewportSize(TELAS_ESTREITAS[0]);
    await conferirDispensada(page, NASCIMENTO);
    await conferirTelasEstreitas(page);
  });

  await test.step('Remover o arquivo pelo teclado devolve as duas opções à pendência', async () => {
    await removerPeloTeclado(page, CASAMENTO);
    await conferirPendentes(page, [NASCIMENTO, CASAMENTO]);
  });
});
