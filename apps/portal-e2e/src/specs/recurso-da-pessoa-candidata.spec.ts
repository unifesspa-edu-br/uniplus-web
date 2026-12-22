import { expect, test, type Page } from '@playwright/test';
import {
  CLASSIFICACAO,
  DADO_JUSTIFICATIVA,
  FIM_DO_PRAZO_NA_TELA,
  MOTIVO_DO_PRAZO_TERMINADO,
  prazoDaLista,
} from '../support/recurso-respostas-simuladas';
import { simularApiDoRecurso, type RecusaDoEnvio } from '../support/recurso-api-simulada';
import {
  botaoDeEnviar,
  CAMINHO_DO_RECURSO,
  CAMINHO_DOS_RECURSOS,
  campoDaJustificativa,
  capturar,
  conferirFocoVisivel,
  conferirSemViolacaoDeAcessibilidade,
  conferirTextoSoNaTela,
  entrarEm,
  tabularAte,
} from '../support/recurso-na-tela';

const TEXTO = 'Peço a revisão da classificação porque a nota da redação está menor que a devida.';
const NOME_DA_CLASSIFICACAO = 'Classificação (Resultado Final)';
const PRIMEIRO_PARAGRAFO = 'Peço a revisão da classificação.';
const SEGUNDO_PARAGRAFO = 'A nota da redação está menor que a devida.';
/** A expressão compara as quebras de linha, que a comparação por texto trataria como espaço. */
const COM_AS_LINHAS = /classificação\.\n\nA nota da redação/;

async function conferirLista(page: Page) {
  await expect(page.getByRole('heading', { name: 'Recursos da inscrição' })).toBeVisible();
  const prazo = page
    .getByRole('listitem')
    .filter({ hasText: 'Resultado da classificação' })
    .first();
  await expect(prazo).toContainText(FIM_DO_PRAZO_NA_TELA);
  await expect(prazo).toContainText(NOME_DA_CLASSIFICACAO);
  await expect(prazo).toContainText('Nota da etapa (Resultado Final)');
  await expect(prazo).toContainText('Você ainda não enviou recurso');
}

async function marcarEPreencherPeloTeclado(page: Page) {
  const decisao = page.getByRole('checkbox', { name: NOME_DA_CLASSIFICACAO });
  await expect(decisao).not.toBeChecked();
  await tabularAte(page, decisao);
  await page.keyboard.press('Space');
  await expect(decisao).toBeChecked();
  await tabularAte(page, campoDaJustificativa(page));
  await page.keyboard.type(TEXTO);
  await conferirTextoSoNaTela(page, TEXTO);
}

/** Abre o formulário de quem ainda não recorreu, com a decisão marcada e o texto escrito. */
async function abrirPreenchido(page: Page, recusas: RecusaDoEnvio[] = []) {
  const api = await simularApiDoRecurso(page, prazoDaLista());
  api.recusas.push(...recusas);
  await entrarEm(page, CAMINHO_DO_RECURSO);
  // O quadro desenhado pelo design system cobre o campo: quem usa a tela clica no rótulo.
  await page.locator('label').filter({ hasText: NOME_DA_CLASSIFICACAO }).click();
  await expect(page.getByRole('checkbox', { name: NOME_DA_CLASSIFICACAO })).toBeChecked();
  await campoDaJustificativa(page).fill(TEXTO);
  return api;
}

async function enviarPeloTeclado(page: Page) {
  await tabularAte(page, botaoDeEnviar(page));
  await page.keyboard.press('Enter');
}

test('mostra na lista e no formulário a decisão contestada e até quando vale o prazo', async ({
  page,
}) => {
  await simularApiDoRecurso(page, prazoDaLista());
  await entrarEm(page, CAMINHO_DOS_RECURSOS);
  await conferirLista(page);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'lista');

  await tabularAte(page, page.getByRole('link', { name: /^Apresentar recurso/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Apresentar recurso', level: 1 })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(FIM_DO_PRAZO_NA_TELA);
  await expect(page.getByRole('checkbox', { name: NOME_DA_CLASSIFICACAO })).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: 'Nota da etapa (Resultado Final)' }),
  ).toBeVisible();
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'formulario');
});

test('apresenta o recurso só pelo teclado e mostra o comprovante com a confirmação', async ({
  page,
}) => {
  const api = await simularApiDoRecurso(page, prazoDaLista());
  await entrarEm(page, CAMINHO_DOS_RECURSOS);
  await tabularAte(page, page.getByRole('link', { name: /^Apresentar recurso/ }));
  await page.keyboard.press('Enter');
  await marcarEPreencherPeloTeclado(page);
  await enviarPeloTeclado(page);

  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DO_RECURSO}/versoes/1$`));
  await expect(page.getByRole('heading', { name: 'Comprovante do recurso' })).toBeFocused();
  await expect(page.getByRole('main')).toContainText(
    'Recurso apresentado. Recebemos a versão 1 em ',
  );
  await expect(page.getByRole('main')).toContainText(TEXTO);
  expect(api.envios).toHaveLength(1);
  expect(api.envios[0].metodo).toBe('POST');
  expect(api.envios[0].chave).toBeTruthy();
  expect(api.envios[0].corpo.decisoes).toEqual([CLASSIFICACAO.decisao]);
  expect(api.envios[0].corpo.respostas).toEqual({ [DADO_JUSTIFICATIVA]: TEXTO });
  await conferirTextoSoNaTela(page, TEXTO);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'comprovante');
});

test('Enter quebra a linha sem enviar, e os parágrafos voltam no comprovante e na alteração', async ({
  page,
}) => {
  const paragrafos = `${PRIMEIRO_PARAGRAFO}\n\n${SEGUNDO_PARAGRAFO}`;
  const api = await abrirPreenchido(page);
  const campo = campoDaJustificativa(page);
  await campo.fill(PRIMEIRO_PARAGRAFO);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type(SEGUNDO_PARAGRAFO);
  await expect(campo).toHaveValue(paragrafos);
  await expect(campo).toHaveAccessibleDescription(/Caracteres restantes: .+ de 5\.000\./);
  expect(api.envios).toEqual([]);
  await enviarPeloTeclado(page);

  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DO_RECURSO}/versoes/1$`));
  expect(api.envios[0].corpo.respostas).toEqual({ [DADO_JUSTIFICATIVA]: paragrafos });
  const resposta = page.locator('.dado__valor').filter({ hasText: SEGUNDO_PARAGRAFO });
  await expect(resposta).toHaveCSS('white-space', 'pre-line');
  await expect(resposta).toHaveText(COM_AS_LINHAS, { useInnerText: true });
  await page.emulateMedia({ media: 'print' });
  await expect(resposta).toHaveCSS('white-space', 'pre-line');
  await expect(resposta).toHaveText(COM_AS_LINHAS, { useInnerText: true });
  await capturar(page, 'comprovante-paragrafos-impressao');

  await page.emulateMedia({ media: null });
  await page.getByRole('link', { name: 'Voltar aos recursos' }).click();
  await page.getByRole('link', { name: /^Alterar recurso/ }).click();
  await expect(campoDaJustificativa(page)).toHaveValue(paragrafos);
});

test('envio recusado mantém o texto e leva o foco ao campo recusado', async ({ page }) => {
  const mensagem = 'Explique com mais detalhes o motivo do recurso.';
  const codigo = 'uniplus.selecao.recurso.resposta_invalida';
  const errors = [{ field: DADO_JUSTIFICATIVA, code: codigo, message: mensagem }];
  await abrirPreenchido(page, [{ status: 422, code: codigo, detail: mensagem, errors }]);
  await enviarPeloTeclado(page);

  await expect(campoDaJustificativa(page)).toBeFocused();
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);
  await expect(page.getByRole('main')).toContainText(mensagem);
  await conferirTextoSoNaTela(page, TEXTO);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'envio-recusado');
});

test('resposta perdida: repetir o mesmo envio não cria outra versão', async ({ page }) => {
  const api = await abrirPreenchido(page);
  api.respostasAPerder = 1;
  await enviarPeloTeclado(page);

  const main = page.getByRole('main');
  await expect(main).toContainText('Não conseguimos confirmar o envio');
  await expect(main).not.toContainText('O recurso não foi enviado');
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'resposta-perdida');

  await enviarPeloTeclado(page);
  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DO_RECURSO}/versoes/1$`));
  await expect(main).toContainText('Recurso apresentado. Recebemos a versão 1 em ');
  expect(api.envios).toHaveLength(2);
  expect(api.envios[1].chave).toBe(api.envios[0].chave);
});

test('resposta perdida e texto mudado: confere o que foi recebido antes de enviar', async ({
  page,
}) => {
  const api = await abrirPreenchido(page);
  api.respostasAPerder = 1;
  await enviarPeloTeclado(page);
  await expect(page.getByRole('main')).toContainText('Não conseguimos confirmar o envio');

  await campoDaJustificativa(page).fill(`${TEXTO} Acrescento o número da questão.`);
  await enviarPeloTeclado(page);

  const main = page.getByRole('main');
  await expect(main).toContainText('ela pode ser do seu envio anterior, que ficou sem resposta');
  await expect(main).not.toContainText('ainda não foi enviado');
  await capturar(page, 'resposta-perdida-conferida');

  await enviarPeloTeclado(page);
  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DO_RECURSO}/versoes/2$`));
  expect(api.envios.map((envio) => [envio.metodo, envio.ifMatch])).toEqual([
    ['POST', null],
    ['POST', null],
    ['PUT', '"1"'],
  ]);
});

test('conflito de versão avisa, mantém o texto e envia sobre a versão nova', async ({ page }) => {
  const api = await simularApiDoRecurso(page, prazoDaLista(1));
  api.recusas.push({
    status: 412,
    code: 'uniplus.selecao.recurso.precondicao_falhou',
    detail: 'O recurso mudou.',
    passaAInformar: prazoDaLista(2),
  });
  await entrarEm(page, CAMINHO_DO_RECURSO);
  await expect(campoDaJustificativa(page)).toHaveValue('Texto gravado na versão 1.');
  await campoDaJustificativa(page).fill(TEXTO);
  await enviarPeloTeclado(page);

  const main = page.getByRole('main');
  await expect(main).toContainText('Outra aba enviou a versão 2.');
  await expect(main).toContainText('Seu texto continua aqui e ainda não foi enviado');
  await expect(
    page.getByRole('link', { name: 'Ver a versão 2 (abre em outra aba)' }),
  ).toBeVisible();
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'conflito-de-versao');

  await enviarPeloTeclado(page);
  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DO_RECURSO}/versoes/3$`));
  expect(api.envios.map((envio) => [envio.metodo, envio.ifMatch])).toEqual([
    ['PUT', '"1"'],
    ['PUT', '"2"'],
  ]);
});

test('sair com texto não enviado pergunta antes, pelo teclado', async ({ page }) => {
  const api = await abrirPreenchido(page);
  const avisaAoFecharAAba = await page.evaluate(
    () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
  );
  expect(avisaAoFecharAAba).toBe(true);
  const voltar = page.getByRole('link', { name: 'Voltar aos recursos' });
  const dialogo = page.getByRole('dialog', { name: 'Sair sem enviar o recurso?' });

  await voltar.focus();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
  await conferirSemViolacaoDeAcessibilidade(page);
  await tabularAte(page, dialogo.getByRole('button', { name: 'Continuar no recurso' }));
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeHidden();
  await expect(voltar).toBeFocused();
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);

  await page.keyboard.press('Enter');
  await tabularAte(page, dialogo.getByRole('button', { name: 'Sair', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${CAMINHO_DOS_RECURSOS}$`));
  expect(api.envios).toEqual([]);
});

test('prazo encerrado no envio mostra o aviso com o foco e mantém o texto', async ({ page }) => {
  const code = 'uniplus.selecao.recurso.fora_do_prazo';
  await abrirPreenchido(page, [{ status: 422, code, detail: MOTIVO_DO_PRAZO_TERMINADO }]);
  await enviarPeloTeclado(page);

  const aviso = page.getByRole('group', { name: 'O recurso não foi enviado' });
  await expect(aviso).toBeFocused();
  await expect(aviso).toContainText('O prazo do recurso terminou. Nenhum recurso foi enviado.');
  await expect(aviso).toContainText('O texto que está nesta página não foi enviado.');
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);
  await expect(botaoDeEnviar(page)).toHaveCount(0);
  await conferirTextoSoNaTela(page, TEXTO);
  await conferirSemViolacaoDeAcessibilidade(page);
  await capturar(page, 'prazo-encerrado');
});

test('sessão encerrada: ao fechar o diálogo, o foco vai à orientação', async ({ page }) => {
  const code = 'uniplus.autenticacao.nao_autenticado';
  await abrirPreenchido(page, [{ status: 401, code, detail: 'Sessão encerrada.' }]);
  await enviarPeloTeclado(page);

  const dialogo = page.getByRole('dialog', { name: 'Sua sessão foi encerrada' });
  await expect(dialogo).toBeVisible();
  // O foco abre no último botão: avançar dali sairia da página no Firefox.
  await expect(dialogo.getByRole('button', { name: 'Entrar novamente' })).toBeFocused();
  const agoraNao = dialogo.getByRole('button', { name: 'Agora não' });
  await page.keyboard.press('Shift+Tab');
  await expect(agoraNao).toBeFocused();
  await conferirFocoVisivel(agoraNao);
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeHidden();
  const orientacao = page.getByRole('group', { name: 'Sua sessão terminou' });
  await expect(orientacao).toBeFocused();
  await expect(orientacao).toContainText('Copie o texto antes de entrar novamente');
  await expect(campoDaJustificativa(page)).toHaveValue(TEXTO);
  await conferirTextoSoNaTela(page, TEXTO);
  await capturar(page, 'sessao-encerrada');
});
