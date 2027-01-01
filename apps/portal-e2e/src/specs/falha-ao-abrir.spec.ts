import { expect, test } from '@playwright/test';
import {
  botaoRecarregar,
  conferirAvisoAcessivel,
  contarPedidosDaApi,
  contarPedidosDeDocumento,
  cortarCodigoInicial,
  cortarTudoMenosDocumento,
  esperarAplicativoAberto,
  esperarAvisoAusente,
  esperarAvisoDeAbertura,
  falharRuntimeConfig,
  reterRecursoDaAbertura,
  registrarFalhasNaAbertura,
  responderRuntimeConfig,
  RUNTIME_CONFIG_COM_PLACEHOLDER,
  RUNTIME_CONFIG_QUEBRADA,
  RUNTIME_CONFIG_SEM_API_URL,
  SELETOR_DO_AVISO,
  simularAberturaValida,
} from '@uniplus/shared-e2e';

const RAIZ = 'ptl-root';
const CENARIOS_DE_ACESSIBILIDADE = [
  { nome: 'claro com CSS', tema: 'light', semCss: false },
  { nome: 'claro sem CSS', tema: 'light', semCss: true },
  { nome: 'escuro com CSS', tema: 'dark', semCss: false },
  { nome: 'escuro sem CSS', tema: 'dark', semCss: true },
] as const;
const RECURSOS = ['script', 'codigo-inicial', 'configuracao'] as const;
const CONFIGURACOES_INVALIDAS = [
  ['JSON quebrado', RUNTIME_CONFIG_QUEBRADA],
  ['placeholder', RUNTIME_CONFIG_COM_PLACEHOLDER],
  ['sem apiUrl', RUNTIME_CONFIG_SEM_API_URL],
] as const;

test('só com o index.html o aviso aparece com o texto exato', async ({ page }) => {
  await cortarTudoMenosDocumento(page);
  await page.goto('./');
  await esperarAvisoDeAbertura(page);
  await expect(page.locator(SELETOR_DO_AVISO)).toBeVisible();
});

for (const resposta of ['abortar', '404'] as const) {
  test(`código inicial indisponível (${resposta}) mostra o aviso e foca o botão`, async ({
    page,
  }) => {
    const documentos = contarPedidosDeDocumento(page);
    const corte = await cortarCodigoInicial(page, resposta);
    await page.goto('./');
    await esperarAvisoDeAbertura(page);
    expect(corte.cortes()).toBeGreaterThan(0);
    await expect(botaoRecarregar(page)).toBeFocused();
    expect(documentos.total()).toBe(1);
  });
}

for (const modo of ['abortar', '503'] as const) {
  test(`configuração não lida (${modo}) mostra o aviso`, async ({ page }) => {
    await falharRuntimeConfig(page, modo);
    await page.goto('./');
    await esperarAvisoDeAbertura(page);
    await expect(page.locator(SELETOR_DO_AVISO)).toBeVisible();
  });
}

for (const [nome, corpo] of CONFIGURACOES_INVALIDAS) {
  test(`configuração inválida (${nome}) mostra o aviso sem chamar a API`, async ({ page }) => {
    await responderRuntimeConfig(page, corpo);
    const api = contarPedidosDaApi(page);
    await page.goto('./');
    await esperarAvisoDeAbertura(page);
    expect(api()).toBe(0);
  });
}

for (const recurso of RECURSOS) {
  test(`rede lenta com ${recurso} retido não mostra o aviso e abre ao soltar`, async ({ page }) => {
    const retido = await reterRecursoDaAbertura(page, recurso);
    await page.goto('./', { waitUntil: 'commit' });
    await retido.alcancado;
    await esperarAvisoAusente(page, recurso);
    await retido.soltar();
    await esperarAplicativoAberto(page, RAIZ);
    await expect(page.locator(SELETOR_DO_AVISO)).toHaveCount(0);
  });
}

test('o botão recarrega no mesmo endereço e o aplicativo abre', async ({ page }) => {
  await simularAberturaValida(page);
  const documentos = contarPedidosDeDocumento(page);
  const corte = await cortarCodigoInicial(page);
  await page.goto('./?abertura=teste');
  await esperarAvisoDeAbertura(page);
  await expect(botaoRecarregar(page)).toBeFocused();
  expect(documentos.total()).toBe(1);
  await corte.religar();
  await page.keyboard.press('Enter');
  await esperarAplicativoAberto(page, RAIZ);
  expect(documentos.total()).toBe(2);
  expect(documentos.enderecos()[1]).toBe(documentos.enderecos()[0]);
});

test('abertura normal não mostra o aviso', async ({ page }) => {
  await simularAberturaValida(page);
  await page.goto('./');
  await esperarAplicativoAberto(page, RAIZ);
  await expect(page.locator(SELETOR_DO_AVISO)).toHaveCount(0);
});

test('convite pela URL recarrega sem aviso nem falha', async ({ page }) => {
  await simularAberturaValida(page);
  const falhas = await registrarFalhasNaAbertura(page);
  const documentos = contarPedidosDeDocumento(page);
  await page.goto(`./#referencia=${crypto.randomUUID()}`, { waitUntil: 'commit' });
  await esperarAplicativoAberto(page, RAIZ);
  expect(documentos.total()).toBe(2);
  expect(await falhas()).toBe(0);
  await expect(page.locator(SELETOR_DO_AVISO)).toHaveCount(0);
  expect(page.url()).not.toContain('#referencia=');
});

for (const cenario of CENARIOS_DE_ACESSIBILIDADE) {
  test(`aviso acessível no tema ${cenario.nome}`, async ({ page }) => {
    await conferirAvisoAcessivel(page, cenario.tema, cenario.semCss);
    await expect(botaoRecarregar(page)).toBeVisible();
  });
}
