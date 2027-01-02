import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import {
  abrirConferenciaParaPublicar,
  ATO,
  RECUSAS_DA_PUBLICACAO,
  SEM_ASSINADO,
} from '../support/api-da-publicacao-da-chamada';
import { ARQUIVO_DA_LISTA } from '../support/api-da-lista-da-chamada';
import { conferirTelaEmCadaLargura } from '../support/api-das-publicacoes-da-fase';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { pdfAssinado } from '../support/envio-dos-assinados';
import { resetPasswords } from '../support/keycloak-login';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { instalarPreferencia } from '../support/tema';

/** A publicação do resultado preliminar de uma chamada, com a API simulada. */

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

const SEM_CONFIRMACAO = 'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';
const JA_PUBLICADO = 'O resultado desta chamada já foi publicado. Veja o ato abaixo.';
const LISTA_MUDOU =
  'A lista mudou desde a sua confirmação. Confira de novo e confirme antes de publicar.';
const IMPEDIMENTOS = [
  {
    codigo: 'uniplus.selecao.resultado_da_chamada.envio_em_aberto',
    mensagem: 'O envio dos documentos ainda não terminou.',
    oQueFazer: 'Aguarde o fim do envio e use Conferir de novo.',
  },
  {
    codigo: 'uniplus.selecao.resultado_da_chamada.encaminhamento_pendente',
    mensagem: 'Há 1 convocado sem banca.',
    oQueFazer: 'Confira as bancas desta chamada',
  },
  {
    codigo: 'uniplus.selecao.resultado_da_chamada.avaliacao_pendente',
    mensagem: 'Faltam 2 avaliações.',
    oQueFazer: 'A tabela Bancas, abaixo, mostra onde falta.',
  },
  {
    codigo: SEM_ASSINADO.codigo,
    mensagem: SEM_ASSINADO.mensagem,
    oQueFazer: 'Envie e confirme os arquivos assinados antes de publicar.',
  },
  {
    codigo: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
    mensagem: 'O documento do resultado não corresponde mais aos dados atuais.',
    oQueFazer: 'Feche a lista de novo e colha novas assinaturas.',
  },
  {
    codigo: 'uniplus.selecao.resultado_da_chamada.correcao_nao_disponivel',
    mensagem: 'Um impedimento para o qual a tela não tem orientação.',
    oQueFazer: '',
  },
];

const publicarResultado = (page: Page) => page.getByRole('button', { name: 'Publicar resultado' });
const formulario = (page: Page) =>
  page.getByRole('dialog', { name: 'Formulário de publicação de documento' });
const enviarFormulario = (page: Page) => page.locator('button[form="pub-form"]');
const confirmacao = (page: Page) => page.getByRole('dialog', { name: 'Publicar o resultado?' });
/** O título que recebe o foco, e não o aviso passageiro de mesmo texto. */
const tituloDoResultado = (page: Page) => page.locator('#publicacao-resultado-titulo');
const resumoDoErro = (page: Page) => formulario(page).getByRole('alert');

/** Quanto o corpo do formulário passa da largura dele: a conferência da página não o alcança. */
const transbordoDoFormulario = (page: Page) =>
  formulario(page)
    .locator('.uni-drawer__body')
    .evaluate((corpo) => corpo.scrollWidth - corpo.clientWidth);

async function acionarPeloTeclado(page: Page, alvo: Locator, tecla = 'Enter'): Promise<void> {
  await tabularAte(page, alvo);
  await conferirFocoVisivel(page);
  await page.keyboard.press(tecla);
}

async function preencherFormulario(page: Page): Promise<void> {
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('resultado.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await acionarPeloTeclado(page, page.locator('#pub-politica'), 'Space');
}

const publicarNaConfirmacao = (page: Page) =>
  confirmacao(page).getByRole('button', { name: 'Publicar', exact: true });

/** O botão fica indisponível enquanto a confirmação relê a conferência. */
async function confirmarNaJanela(page: Page): Promise<void> {
  await expect(publicarNaConfirmacao(page)).not.toHaveAttribute('aria-disabled', 'true');
  await acionarPeloTeclado(page, publicarNaConfirmacao(page));
}

async function confirmar(page: Page): Promise<void> {
  await acionarPeloTeclado(page, enviarFormulario(page));
  await confirmarNaJanela(page);
}

async function publicar(page: Page): Promise<void> {
  await publicarResultado(page).click();
  await preencherFormulario(page);
  await confirmar(page);
}

async function conferirAtoPublicado(page: Page): Promise<void> {
  const secao = page.locator('section[aria-labelledby="publicacao-resultado-titulo"]');
  await expect(tituloDoResultado(page)).toHaveText('Resultado publicado');
  await expect(tituloDoResultado(page)).toBeFocused();
  await expect(secao).toContainText(`${ATO.tipoNome} nº ${ATO.numero}`);
  await expect(secao).toContainText('15/01/2027');
  await expect(secao).toContainText('Recurso aceito a partir de');
  await expect(secao.getByRole('button', { name: /edital\.pdf/ })).toBeVisible();
  await expect(publicarResultado(page)).toHaveCount(0);
  await expect(page.locator('sel-lista-da-chamada input[type="file"]')).toHaveCount(0);
}

test('pelo teclado, envia o assinado que falta, publica e vê o ato', async ({ page }) => {
  const api = await abrirConferenciaParaPublicar(page, { assinada: false });
  await expect(page.getByText(SEM_ASSINADO.mensagem)).toBeVisible();
  await expect(publicarResultado(page)).toHaveCount(0);

  const enviarAssinado = page.getByRole('button', {
    name: `Enviar assinado de ${ARQUIVO_DA_LISTA}`,
  });
  await page
    .getByLabel(`Arquivo assinado de ${ARQUIVO_DA_LISTA}`)
    .setInputFiles(pdfAssinado('lista-assinada.pdf'));
  await acionarPeloTeclado(page, enviarAssinado);
  await expect(publicarResultado(page)).toBeVisible({ timeout: 15_000 });
  // O botão de publicar aparece acima de quem enviou: volta-se até ele.
  await expect(enviarAssinado).toBeFocused();
  await tabularAte(page, publicarResultado(page), 'Shift+Tab');
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await preencherFormulario(page);
  await acionarPeloTeclado(page, enviarFormulario(page));
  await expect(confirmacao(page)).toContainText(
    '1ª chamada · Habilitação: 45 pessoas. Prazo de recurso previsto: a partir de',
  );
  await expect(confirmacao(page)).toContainText('A publicação não pode ser desfeita.');
  await confirmarNaJanela(page);

  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(1);
  expect(api.pedidos[0].chave).not.toBe('');
  expect(api.pedidos[0].corpo).toMatchObject({
    documentoDoResultadoId: 'lista-1',
    arquivosAssinados: [{ arquivoId: 'arquivo-1', assinadoId: api.assinados.enviados[0] }],
    politicaDeDivulgacaoConfirmada: true,
  });
  await conferirTelaEmCadaLargura(page);
});

test('lista de uma vez o que impede publicar, com o que fazer, sem o botão', async ({ page }) => {
  const impedimentos = IMPEDIMENTOS.map(({ codigo, mensagem }) => ({ codigo, mensagem }));
  await abrirConferenciaParaPublicar(page, { impedimentos });

  const itens = page.locator('sel-o-que-impede-publicar li');
  await expect(itens).toHaveCount(IMPEDIMENTOS.length);
  for (const [posicao, { mensagem, oQueFazer }] of IMPEDIMENTOS.entries()) {
    await expect(itens.nth(posicao)).toContainText(mensagem);
    await expect(itens.nth(posicao)).toContainText(oQueFazer);
  }
  await expect(publicarResultado(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

test('mostra as recusas juntas, guarda o formulário e aceita nova tentativa', async ({ page }) => {
  const api = await abrirConferenciaParaPublicar(page, { primeiraResposta: 'recusa' });

  await publicar(page);

  await expect(resumoDoErro(page)).toBeFocused();
  for (const { message } of RECUSAS_DA_PUBLICACAO)
    await expect(resumoDoErro(page)).toContainText(message);
  await expect(page.locator('#pub-politica')).toBeChecked();
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await conferirTelaEmCadaLargura(page);
  await confirmar(page);

  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(2);
  expect(api.pedidos[1].chave).not.toBe(api.pedidos[0].chave);
});

test('com a lista trocada depois da recusa, pede nova confirmação e publica a nova', async ({
  page,
}) => {
  const api = await abrirConferenciaParaPublicar(page, {
    primeiraResposta: 'recusa',
    listaNovaNaRecusa: true,
  });

  await publicar(page);

  await expect(page.locator('#pub-politica-mudanca')).toHaveText(LISTA_MUDOU);
  await expect(page.locator('#pub-politica')).not.toBeChecked();
  await expect(resumoDoErro(page)).toContainText(RECUSAS_DA_PUBLICACAO[0].message);
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await conferirTelaEmCadaLargura(page);
  await acionarPeloTeclado(page, page.locator('#pub-politica'), 'Space');
  await confirmar(page);

  await conferirAtoPublicado(page);
  expect(api.pedidos[0].corpo).toMatchObject({ documentoDoResultadoId: 'lista-1' });
  expect(api.pedidos[1].corpo).toMatchObject({ documentoDoResultadoId: 'lista-2' });
});

test('sem resposta, manda conferir e repete o mesmo pedido com a mesma chave', async ({ page }) => {
  const api = await abrirConferenciaParaPublicar(page, { primeiraResposta: 'sem-resposta' });

  await publicar(page);

  await expect(resumoDoErro(page)).toContainText(SEM_CONFIRMACAO);
  await expect(enviarFormulario(page)).not.toHaveAttribute('aria-disabled', 'true');
  await confirmar(page);

  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(2);
  expect(api.pedidos[1]).toEqual(api.pedidos[0]);
});

test('um segundo clique enquanto publica não envia outro pedido', async ({ page }) => {
  let responderAoPedido: () => void = () => undefined;
  const antesDeResponder = new Promise<void>((resolver) => (responderAoPedido = resolver));
  const api = await abrirConferenciaParaPublicar(page, { antesDeResponder });
  await publicarResultado(page).click();
  await preencherFormulario(page);
  await enviarFormulario(page).click();

  await expect(publicarNaConfirmacao(page)).not.toHaveAttribute('aria-disabled', 'true');
  await publicarNaConfirmacao(page).dblclick();
  await expect(enviarFormulario(page)).toHaveText('Publicando…');
  await enviarFormulario(page).press('Enter');
  await expect(confirmacao(page)).toBeHidden();
  responderAoPedido();

  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(1);
});

test('publicado por outra pessoa, fecha o formulário e mostra o ato', async ({ page }) => {
  const api = await abrirConferenciaParaPublicar(page, {
    primeiraResposta: 'publicado-por-outra-pessoa',
  });

  await publicar(page);

  await expect(page.getByText(JA_PUBLICADO)).toBeVisible();
  await expect(formulario(page)).toBeHidden();
  await conferirAtoPublicado(page);
  expect(api.pedidos).toHaveLength(1);
});

test('a conta que não pode publicar não vê o botão', async ({ page }) => {
  await abrirConferenciaParaPublicar(page, { podePublicar: false });

  await expect(page.getByText('A conferência não encontrou impedimento.')).toBeVisible();
  await expect(publicarResultado(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

for (const tema of ['light', 'dark', 'contrast'] as const) {
  test(`o botão e o formulário cabem em 320 px no tema ${tema}`, async ({ page }) => {
    await instalarPreferencia(page, tema);
    await abrirConferenciaParaPublicar(page);

    await expect(publicarResultado(page)).toBeVisible();
    await conferirTelaEmCadaLargura(page);
    await publicarResultado(page).click();
    await expect(formulario(page)).toBeVisible();
    await conferirTelaEmCadaLargura(page);
    await page.setViewportSize({ width: 320, height: 800 });
    await expect.poll(() => transbordoDoFormulario(page)).toBeLessThanOrEqual(1);
  });
}
