import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  assertReflowContract,
  PDF_MINIMO,
  prepararSeletorDeArquivo,
  runAxeWcagAA,
} from '@uniplus/shared-e2e';
import {
  abrirConvocacaoInexistente,
  abrirFormularioDaConvocacao,
  abrirFormularioQueSalva,
  COM_PRAZO_ABERTO,
  COM_PRAZO_ENCERRADO,
  COM_PRAZO_NAO_ABERTO,
  comEnvio,
  CURSO_DE_NOME_LONGO,
  OUTRA_CONVOCACAO,
} from '../support/convocacao-simulada';
import {
  abrirFormularioComDocumentos,
  DECLARACAO,
  LAUDO,
  RESPOSTA_QUE_PEDE_A_DECLARACAO,
  SECAO_DE_DOCUMENTOS,
  simularArmazenamento,
} from '../support/documentos-da-convocacao-simulados';
import { elementosAlemDaJanela } from '../support/elementos-alem-da-janela';
import { TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';

const INICIO = '03/02/2027, 09:00, horário de Belém';
const FIM = '04/02/2027, 18:00, horário de Belém';
const ENVIO = '03/02/2027, 10:22, horário de Belém';

const ANTES_DO_PRAZO = '2026-06-01T12:00:00Z';
const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const DEPOIS_DO_PRAZO = '2028-01-01T12:00:00Z';

// Em cada caso o relógio do aparelho contradiz a API, para provar que só o que ela informa conta.
const ESTADOS_COM_FORMULARIO = [
  {
    estado: 'aberto',
    resumo: COM_PRAZO_ABERTO,
    relogio: DEPOIS_DO_PRAZO,
    titulo: 'O prazo de envio está aberto',
    texto: `O prazo termina em ${FIM}.`,
  },
  {
    estado: 'aberto e o formulário enviado',
    resumo: comEnvio(COM_PRAZO_ABERTO),
    relogio: ANTES_DO_PRAZO,
    titulo: 'Formulário enviado',
    texto: `Enviado em ${ENVIO}. O prazo termina em ${FIM}. Vale o que você enviou: uma mudança feita aqui só passa a valer depois de um novo envio.`,
  },
];
const ESTADOS_SEM_FORMULARIO = [
  {
    estado: 'não aberto',
    resumo: COM_PRAZO_NAO_ABERTO,
    relogio: DURANTE_O_PRAZO,
    titulo: 'O prazo de envio ainda não começou',
    texto: `Você poderá preencher este formulário a partir de ${INICIO}. O prazo termina em ${FIM}.`,
  },
  {
    estado: 'encerrado e o formulário enviado',
    resumo: comEnvio(COM_PRAZO_ENCERRADO),
    relogio: DURANTE_O_PRAZO,
    titulo: 'Formulário enviado',
    texto: `Enviado em ${ENVIO}. O prazo de envio terminou em ${FIM}. Vale o que você enviou, e não é mais possível alterar as respostas.`,
  },
  {
    estado: 'encerrado sem envio',
    resumo: COM_PRAZO_ENCERRADO,
    relogio: ANTES_DO_PRAZO,
    titulo: 'O prazo terminou e o formulário não foi enviado',
    texto: `O prazo de envio desta convocação terminou em ${FIM}. Não é mais possível preencher nem enviar este formulário.`,
  },
];

// O fuso do aparelho também não conta: as datas saem no horário de Belém.
test.use({ timezoneId: 'Asia/Tokyo' });

const tituloDaPagina = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Formulário da convocação' });
const formulario = (page: Page): Locator =>
  page.getByRole('region', { name: 'Habilitação', exact: true });
const linkDasInscricoes = (page: Page): Locator =>
  page.getByRole('main').getByRole('link', { name: 'Ver minhas inscrições' });

async function prepararAparelho(page: Page, relogio: string, largura = 320): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  await page.clock.install({ time: new Date(relogio) });
}

async function conferirSituacao(page: Page, titulo: string, texto: string): Promise<void> {
  await expect(page.getByText(titulo, { exact: true })).toBeVisible();
  await expect(page.getByText(texto, { exact: true })).toBeVisible();
  await expect(page.getByText(CURSO_DE_NOME_LONGO, { exact: true })).toBeVisible();
}

/** O portal rola por dentro e esconde o excesso, que não aparece na largura do documento. */
async function conferirAcessibilidadeELargura(page: Page): Promise<void> {
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(resultado.violations).toEqual([]);
}

const respostaFinal = (page: Page): Locator =>
  page.getByRole('textbox', { name: 'Resposta final' });

async function responderNaUltimaSecao(page: Page, resposta: string): Promise<void> {
  for (const secao of TITULOS_DAS_SECOES.slice(1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
  await respostaFinal(page).fill(resposta);
}

async function salvarRascunho(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
}

async function avancarComTabAte(page: Page, alvo: Locator): Promise<void> {
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(alvo).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 20_000 });
}

async function irASecaoSeguintePeloTeclado(page: Page, seguinte: string): Promise<void> {
  await avancarComTabAte(page, page.getByRole('button', { name: `Avançar para ${seguinte}` }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 3, name: seguinte })).toBeFocused();
}

const PDF = { name: 'laudo.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO };
const SECOES_ATE_OS_DOCUMENTOS = TITULOS_DAS_SECOES.slice(
  1,
  TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS) + 1,
);
const arquivosDoLaudo = (page: Page): Locator =>
  page.getByRole('list', { name: `Arquivos: ${LAUDO}` });
const botaoDeEnviar = (page: Page, documento: string): Locator =>
  page.getByRole('button', { name: `Enviar ${documento}` });

const campoDoArquivo = (page: Page, documento: string): Locator =>
  page
    .locator('ui-file-upload')
    .filter({ has: botaoDeEnviar(page, documento) })
    .locator('input[type="file"]');

/**
 * Anota no campo se o clique chegou a ele. Separa a falha da tela, que não acionou o campo,
 * da falha do navegador de teste, que não entregou a escolha do arquivo.
 */
async function vigiarOClique(campo: Locator): Promise<void> {
  await campo.evaluate((elemento) =>
    elemento.addEventListener('click', () => elemento.setAttribute('data-clicado', 'sim')),
  );
}

/** Abre o seletor de arquivos pelo botão em foco e escolhe o laudo. */
async function escolherOLaudoPeloTeclado(page: Page): Promise<void> {
  const seletor = prepararSeletorDeArquivo(page);
  await avancarComTabAte(page, botaoDeEnviar(page, LAUDO));
  const campo = campoDoArquivo(page, LAUDO);
  await vigiarOClique(campo);
  await page.keyboard.press('Enter');
  await expect(campo, 'o Enter deve acionar o campo de arquivo').toHaveAttribute(
    'data-clicado',
    'sim',
  );
  await (await seletor).setFiles(PDF);
}

async function irAosDocumentos(page: Page): Promise<void> {
  for (const secao of SECOES_ATE_OS_DOCUMENTOS)
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
}

for (const { estado, resumo, relogio, titulo, texto } of ESTADOS_COM_FORMULARIO) {
  test(`com o prazo ${estado}, mostra a situação e o formulário em 320 px`, async ({ page }) => {
    await prepararAparelho(page, relogio);
    await abrirFormularioDaConvocacao(page, resumo);

    await conferirSituacao(page, titulo, texto);
    await expect(formulario(page)).toBeVisible();
    await expect(linkDasInscricoes(page)).toHaveCount(0);
    await conferirAcessibilidadeELargura(page);
  });
}

for (const { estado, resumo, relogio, titulo, texto } of ESTADOS_SEM_FORMULARIO) {
  test(`com o prazo ${estado}, explica sem mostrar o formulário em 320 px`, async ({ page }) => {
    await prepararAparelho(page, relogio);
    await abrirFormularioDaConvocacao(page, resumo);

    await conferirSituacao(page, titulo, texto);
    await expect(formulario(page)).toHaveCount(0);
    await expect(linkDasInscricoes(page)).toHaveAttribute('href', '/inscricao');
    await conferirAcessibilidadeELargura(page);
  });
}

test('a convocação inexistente mostra o título da API e o caminho de volta em 320 px', async ({
  page,
}) => {
  const titulo = 'Esta convocação não é da sua inscrição neste processo seletivo.';
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirConvocacaoInexistente(page, titulo);

  await expect(page.getByRole('main').getByRole('alert')).toContainText(titulo);
  await expect(formulario(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0);
  await expect(linkDasInscricoes(page)).toHaveAttribute('href', '/inscricao');
  await conferirAcessibilidadeELargura(page);
});

for (const largura of [320, 1280]) {
  test(`o formulário é alcançado e percorrido só pelo teclado em ${largura} px`, async ({
    page,
  }) => {
    await prepararAparelho(page, DEPOIS_DO_PRAZO, largura);
    await abrirFormularioDaConvocacao(page, COM_PRAZO_ABERTO);
    await expect(formulario(page)).toBeVisible();
    await expect(tituloDaPagina(page)).toBeFocused();

    for (const secao of TITULOS_DAS_SECOES.slice(1)) await irASecaoSeguintePeloTeclado(page, secao);
    const resposta = respostaFinal(page);
    await avancarComTabAte(page, resposta);
    await page.keyboard.type('Resposta de exemplo');

    await expect(resposta).toHaveValue('Resposta de exemplo');
    await conferirAcessibilidadeELargura(page);
  });
}

test('salva o rascunho e salva de novo com a versão que recebeu, em 320 px', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioQueSalva(page);
  await responderNaUltimaSecao(page, 'Resposta de exemplo');
  await salvarRascunho(page);

  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /enviar/i })).toHaveCount(0);
  await conferirAcessibilidadeELargura(page);
  expect(guardado.respostas).toMatchObject({ RESPOSTA_FINAL: 'Resposta de exemplo' });

  await respostaFinal(page).fill('Resposta corrigida');
  await salvarRascunho(page);
  await expect
    .poll(() => guardado.respostas)
    .toMatchObject({ RESPOSTA_FINAL: 'Resposta corrigida' });
});

test('o formulário mudado em outra aba mantém o digitado e só salva quando a pessoa manda', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioQueSalva(page);
  await responderNaUltimaSecao(page, 'Resposta desta aba');
  guardado.gravar({ RESPOSTA_FINAL: 'Resposta da outra aba' });
  await salvarRascunho(page);

  const resultado = page.getByRole('group', { name: 'Resultado do salvamento' });
  await expect(resultado).toBeFocused();
  await expect(resultado).toContainText('O formulário foi atualizado');
  await expect(resultado).toContainText('Resposta da outra aba');
  expect(guardado.respostas).toEqual({ RESPOSTA_FINAL: 'Resposta da outra aba' });
  await conferirAcessibilidadeELargura(page);

  await resultado.getByRole('button', { name: 'Resposta final' }).click();
  await expect(respostaFinal(page)).toBeFocused();
  await expect(respostaFinal(page)).toHaveValue('Resposta desta aba');
  await salvarRascunho(page);
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible();
  expect(guardado.respostas).toMatchObject({ RESPOSTA_FINAL: 'Resposta desta aba' });
});

test('sair com alteração não salva pede confirmação', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 1280);
  await abrirFormularioQueSalva(page);
  await responderNaUltimaSecao(page, 'Resposta de exemplo');
  const dialogo = page.getByRole('dialog', { name: 'Sair do formulário?' });

  const minhasInscricoes = page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Minhas inscrições' });

  await minhasInscricoes.click();
  await dialogo.getByRole('button', { name: 'Continuar no formulário' }).click();
  await expect(respostaFinal(page)).toHaveValue('Resposta de exemplo');

  await minhasInscricoes.click();
  await dialogo.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/inscricao$/);
});

test('anexa um documento só pelo teclado e salva o rascunho em seguida, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioComDocumentos(page);
  await expect(tituloDaPagina(page)).toBeFocused();
  for (const secao of SECOES_ATE_OS_DOCUMENTOS) await irASecaoSeguintePeloTeclado(page, secao);

  await escolherOLaudoPeloTeclado(page);

  const arquivos = arquivosDoLaudo(page);
  await expect(arquivos).toContainText('Arquivo 1');
  await expect(arquivos.getByRole('button', { name: /^Baixar Arquivo 1/ })).toBeVisible({
    timeout: 15_000,
  });
  await conferirAcessibilidadeELargura(page);

  await irASecaoSeguintePeloTeclado(page, TITULOS_DAS_SECOES[7]);
  await avancarComTabAte(page, respostaFinal(page));
  await page.keyboard.type('Resposta de exemplo');
  await avancarComTabAte(page, page.getByRole('button', { name: 'Salvar rascunho', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible();
  expect(guardado.respostas).toMatchObject({ RESPOSTA_FINAL: 'Resposta de exemplo' });
});

test('com o armazenamento fora do ar, explica, e tentar de novo conclui o envio, em 320 px', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioComDocumentos(page);
  await irAosDocumentos(page);
  await simularArmazenamento(page, 503);
  await escolherOLaudoPeloTeclado(page);

  const tentarNovamente = arquivosDoLaudo(page).getByRole('button', { name: /^Tentar novamente/ });
  await expect(tentarNovamente).toBeVisible();
  await conferirAcessibilidadeELargura(page);

  await simularArmazenamento(page);
  await tentarNovamente.click();
  await expect(
    arquivosDoLaudo(page).getByRole('button', { name: /^Baixar Arquivo 1/ }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(tentarNovamente).toHaveCount(0);
});

test('remover o arquivo de quem tem duas convocações pede confirmação, só pelo teclado', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  await abrirFormularioComDocumentos(page, [OUTRA_CONVOCACAO]);
  await irAosDocumentos(page);
  await escolherOLaudoPeloTeclado(page);
  const remover = arquivosDoLaudo(page).getByRole('button', { name: /^Remover Arquivo 1/ });
  await expect(remover).toBeVisible();

  await avancarComTabAte(page, remover);
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: 'Remover o arquivo?' });
  await expect(dialogo).toContainText('Este arquivo vale para todas as suas convocações.');
  await conferirAcessibilidadeELargura(page);
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(remover).toBeFocused();

  await page.keyboard.press('Enter');
  await avancarComTabAte(page, dialogo.getByRole('button', { name: 'Remover arquivo' }));
  await page.keyboard.press('Enter');
  await expect(arquivosDoLaudo(page)).toHaveCount(0);
  await expect(botaoDeEnviar(page, LAUDO)).toBeFocused();
});

test('a lista de documentos muda conforme a resposta, antes de salvar', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO);
  const guardado = await abrirFormularioComDocumentos(page);
  await responderNaUltimaSecao(page, RESPOSTA_QUE_PEDE_A_DECLARACAO);
  await page.getByRole('button', { name: `Voltar para ${SECAO_DE_DOCUMENTOS}` }).click();

  await expect(botaoDeEnviar(page, LAUDO)).toBeVisible();
  await expect(botaoDeEnviar(page, DECLARACAO)).toBeVisible();
  expect(guardado.respostas).toEqual({});
  await conferirAcessibilidadeELargura(page);
});
