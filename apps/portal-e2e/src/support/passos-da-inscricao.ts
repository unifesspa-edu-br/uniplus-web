import {
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
  type Response,
} from '@playwright/test';
import { aguardarLiberacao } from './aguardar-liberacao';
import { keycloakLogin } from './keycloak-login';
import { API_URL, PERSONA, PROCESSO_ID, somenteDigitos } from './persona-da-inscricao';

/** O botão muda após o primeiro envio e conforme a pessoa alterou algo na tela. */
export type EnvioDaInscricao = 'primeiro' | 'reenvio' | 'reenvio-com-alteracao';

const nomesDoBotaoDeEnvio: Record<EnvioDaInscricao, string> = {
  primeiro: 'Enviar inscrição',
  reenvio: 'Reenviar inscrição',
  'reenvio-com-alteracao': 'Enviar as alterações',
};

export function botaoDeEnvio(page: Page, envio: EnvioDaInscricao = 'primeiro'): Locator {
  return page.getByRole('button', { name: nomesDoBotaoDeEnvio[envio], exact: true });
}

/**
 * Os formulários ficam todos no documento, e só o atual aparece: sem esperar a troca, o passo seguinte
 * pode pegar o botão do formulário que está saindo.
 */
async function abrirUltimo(formularios: Locator): Promise<void> {
  const ultimo = formularios.getByRole('button').last();
  await ultimo.click();
  await expect(ultimo).toHaveAttribute('aria-current', 'step');
}

export async function irAoUltimoPasso(
  page: Page,
  envio: EnvioDaInscricao = 'primeiro',
): Promise<void> {
  const formularios = page.getByRole('navigation', { name: 'Formulários da inscrição' });
  if (await formularios.isVisible()) await abrirUltimo(formularios);
  const passos = page.getByRole('navigation', { name: /Passos da inscrição|Seções do formulário/ });
  await passos.getByRole('button').last().click();
  await expect(botaoDeEnvio(page, envio)).toBeVisible();
}

export async function enviarPeloTeclado(
  page: Page,
  envio: EnvioDaInscricao = 'primeiro',
): Promise<void> {
  await irAoUltimoPasso(page, envio);
  const enviar = botaoDeEnvio(page, envio);
  // O botão só se ativa com o formulário válido; o foco só se fixa nele depois disso.
  await expect(enviar).toBeEnabled();
  await enviar.focus();
  await expect(enviar).toBeFocused();
  await page.keyboard.press('Enter');
}

/**
 * A vitrine pagina os certames por data de encerramento, e a base local acumula processos de
 * teste: a busca traz o processo da execução à primeira página.
 */
export async function abrirVitrineDo(page: Page, processo: string): Promise<void> {
  await page.goto('/processos');
  // O título já está na lista sem filtro. Sem esperar a busca, o resultado dela chega depois,
  // redesenha a lista e fecha o que estiver aberto.
  const busca = page.waitForResponse(
    (resposta) => new URL(resposta.url()).searchParams.get('q') === processo,
  );
  await page.getByRole('searchbox', { name: 'Buscar por edital ou título' }).fill(processo);
  await busca;
  await expect(page.getByRole('heading', { level: 3, name: processo }).first()).toBeVisible();
}

export async function esperarOEditalNaVitrine(page: Page, processo: string): Promise<Locator> {
  const edital = page
    .getByRole('link', { name: `Ver edital — ${processo} (abre em nova aba)` })
    .first();
  // O endereço é registrado após a cópia assíncrona do PDF ao acervo público.
  await expect(async () => {
    await abrirVitrineDo(page, processo);
    await expect(edital).toBeVisible({ timeout: 500 });
  }, 'O edital não apareceu na vitrine em 60 s.').toPass({
    timeout: 60_000,
    intervals: [250, 500, 1_000, 2_000],
  });
  return edital;
}

/** O nome com que o processo de teste foi divulgado, como a lista de inscrições o mostra. */
export async function nomeDivulgado(request: APIRequestContext): Promise<string> {
  const certame = await request.get(`${API_URL}/api/selecao/certames/${PROCESSO_ID}`, {
    headers: { Accept: 'application/vnd.uniplus.certame.v1+json' },
  });
  expect(certame.ok()).toBe(true);
  return ((await certame.json()) as { nome: string }).nome;
}

/** A inscrição do processo de teste na lista: o candidato pode ter inscrições em outros processos. */
export const inscricaoNaLista = (page: Page, processo: string): Locator =>
  page
    .getByRole('listitem')
    .or(page.getByRole('article'))
    .filter({ has: page.getByRole('heading', { name: processo, exact: true }) });

export const tituloDoComprovante = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Comprovante de inscrição' });

/** O envio confirmado abre o comprovante dele, sem passar pelas minhas inscrições. */
export async function esperarComprovanteDoEnvio(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/inscricao\/comprovante\/[^/]+\/\d+$/);
  await expect(tituloDoComprovante(page)).toBeVisible();
}

/** O documento do comprovante fica no conteúdo principal da página. */
export const comprovante = (page: Page): Locator => page.getByRole('main');

/** O documento pode ter pontuação; os dígitos só provam ausência, pois podem vir de outro campo. */
export async function digitosDoComprovante(page: Page): Promise<string> {
  return somenteDigitos(await comprovante(page).innerText());
}

/** Confere o valor da linha do RG, sem considerar o texto dos outros campos. */
export async function conferirRgCompletoNoComprovante(page: Page, rg: string): Promise<void> {
  expect(
    somenteDigitos(await valorDaLinhaDoComprovante(page, 'Número do RG')),
    'O comprovante do próprio candidato deve exibir o RG completo.',
  ).toBe(somenteDigitos(rg));
}

async function valorDaLinhaDoComprovante(page: Page, rotulo: string): Promise<string> {
  return comprovante(page)
    .locator('dl > div', { has: page.getByText(rotulo, { exact: true }) })
    .locator('dd')
    .innerText();
}

export const secaoDoComprovante = (page: Page, titulo: string): Locator =>
  comprovante(page).locator('ui-secao-de-documento', {
    has: page.getByRole('heading', { name: titulo, exact: true }),
  });

/** A seção do comprovante com as modalidades em que o envio concorre. */
export const modalidadesDoComprovante = (page: Page): Locator =>
  secaoDoComprovante(page, 'Modalidades de concorrência');

/**
 * Ancestrais do comprovante que, na mídia corrente, cortam o que passa da própria altura. Na
 * impressão o único que pode crescer é o documento: qualquer outro corta o papel na primeira tela.
 */
export const ancestraisQueCortamOComprovante = (page: Page): Promise<string[]> =>
  comprovante(page).evaluate((documento) => {
    const cortes: string[] = [];
    for (let el = documento.parentElement; el && el !== document.body; el = el.parentElement) {
      const { overflowY } = getComputedStyle(el);
      if (overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 1) {
        cortes.push(`${el.tagName.toLowerCase()}.${el.className}`);
      }
    }
    return cortes;
  });

/** Roda `passo` numa janela de `altura` px e volta à janela de antes para os passos seguintes. */
export async function comJanelaDeAltura(
  page: Page,
  altura: number,
  passo: () => Promise<void>,
): Promise<void> {
  const janela = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ width: janela.width, height: altura });
  await passo();
  await page.setViewportSize(janela);
}

/** Abre a tela Meu perfil pelo menu da conta. */
export async function abrirMeuPerfil(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Abrir menu da conta de / }).click();
  await page.getByTestId('auth-user-profile-item').click();
}

/** A atualização de perfil do Keycloak, aberta a partir de Meu perfil, e a volta ao portal. */
export async function gravarNomeSocialNaConta(page: Page, valor: string): Promise<void> {
  const acao = page.getByTestId('auth-profile-nome-social-acao');
  if (!(await acao.isVisible())) await abrirMeuPerfil(page);
  await acao.click();
  const nomeSocial = page.getByLabel('Nome social');
  await expect(nomeSocial).toBeVisible();
  // Na conta, o titular edita só o nome social: o nome civil e o e-mail ficam travados.
  await expect(page.locator('input[name="firstName"]')).not.toBeEditable();
  await expect(page.locator('input[name="email"]')).not.toBeEditable();
  await nomeSocial.fill(valor);
  await page.locator('[type="submit"]').first().click();
  await expect(page).toHaveURL(new RegExp(`/inscricao/${PROCESSO_ID}`));
}

/**
 * Uma rodada anterior interrompida pode ter deixado o nome social na conta: o cenário parte da
 * conta sem ele.
 */
export async function partirDaContaSemNomeSocial(page: Page): Promise<void> {
  await abrirMeuPerfil(page);
  const acao = page.getByTestId('auth-profile-nome-social-acao');
  if ((await acao.textContent())?.includes('Alterar')) {
    await gravarNomeSocialNaConta(page, '');
    return;
  }
  await page.keyboard.press('Escape');
  await expect(acao).toBeHidden();
}

function eGravacaoDoRascunho(respostaDaGravacao: Response, processoId: string): boolean {
  return (
    respostaDaGravacao.url().endsWith(`/processos-seletivos/${processoId}/inscricao`) &&
    respostaDaGravacao.request().method() === 'PUT'
  );
}

export function regiaoDeAvisoDaPagina(page: Page): Locator {
  return page.locator(
    'ptl-inscricao-do-candidato-page > ui-regiao-de-aviso.sr-only[aria-live="polite"]',
  );
}

export function esperarAGravacaoDoRascunho(page: Page, processoId: string): Promise<Response> {
  return page.waitForResponse((resposta) => eGravacaoDoRascunho(resposta, processoId));
}

export async function conferirGravacaoDoRascunhoConcluida(
  page: Page,
  respostaDaGravacao: Response,
): Promise<void> {
  expect(respostaDaGravacao.status(), 'A gravação do rascunho deve ser aceita.').toBe(200);
  await expect(page.getByRole('button', { name: 'Salvar rascunho', exact: true })).toBeVisible();
  await expect(regiaoDeAvisoDaPagina(page)).toHaveText('Rascunho salvo.');
}

/** Só o rascunho se salva: a inscrição já enviada muda apenas por um novo envio. */
export async function salvarRascunhoSeHouver(page: Page): Promise<void> {
  const salvar = page.getByRole('button', { name: 'Salvar rascunho', exact: true });
  if (!(await salvar.isVisible())) return;
  const gravacao = esperarAGravacaoDoRascunho(page, PROCESSO_ID);
  await salvar.click();
  await conferirGravacaoDoRascunhoConcluida(page, await gravacao);
}

/**
 * Segura a primeira gravação que sai para `sufixo` e conta quantas saem. O navegador real é quem
 * prova que Enter e Espaço no botão indisponível não geram outra requisição.
 */
type GravacaoSegurada = { pedidos: () => number; liberar: () => void };

export async function conferirTeclasDuranteGravacao(page: Page, nome: string): Promise<void> {
  await page.keyboard.press('Enter');
  const salvando = page.getByRole('button', { name: nome, exact: true });
  await expect(salvando).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await salvando.dispatchEvent('click');
}

export async function segurarGravacao(
  page: Page,
  sufixo: string,
  metodo: 'PUT' | 'POST',
): Promise<GravacaoSegurada> {
  let total = 0;
  const { espera, liberar } = aguardarLiberacao();
  await page.route(`**/api/selecao/processos-seletivos/${PROCESSO_ID}/${sufixo}`, async (rota) => {
    if (rota.request().method() !== metodo) return rota.continue();
    total++;
    await espera;
    return rota.continue();
  });
  return { pedidos: () => total, liberar };
}

export async function abrirInscricaoComo(page: Page, usuario: string): Promise<void> {
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, usuario, PERSONA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Inscrição' })).toBeVisible();
}

/**
 * Depois de um envio recusado, a recusa está nos dois lugares: no resumo de recusas, que leva ao
 * campo, e no campo, ligada a ele pela descrição acessível; e o leitor de tela é avisado uma vez.
 */
export async function conferirRecusaDoCampo(
  page: Page,
  campo: Locator,
  rotulo: string,
  mensagem: string,
): Promise<void> {
  const texto = new RegExp(mensagem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const resumo = page.getByRole('region', { name: 'O servidor recusou 1 resposta' });
  await expect(resumo.getByRole('button', { name: new RegExp(`${rotulo}\\s*:`) })).toContainText(
    texto,
  );
  await expect(campo).toHaveAccessibleDescription(texto);
  await esperarOAvisoDeRecusa(page);
}

export async function esperarOAvisoDeRecusa(page: Page): Promise<void> {
  const avisos = page.locator('[aria-live="polite"]', {
    hasText: 'Uma resposta foi recusada. Corrija e tente de novo.',
  });
  await expect(avisos).toHaveCount(1);
}

/** Texto do comprovante sem os itens da seção de modalidades; o resto fica intacto. */
async function textoForaDasModalidades(page: Page): Promise<string> {
  return comprovante(page).evaluate((raiz) => {
    const copia = raiz.cloneNode(true) as HTMLElement;
    const secoes = [...copia.querySelectorAll('ui-secao-de-documento')].filter((secao) =>
      [...secao.querySelectorAll('h1,h2,h3,h4,h5,h6')].some(
        (h) => h.textContent?.trim() === 'Modalidades de concorrência',
      ),
    );
    secoes.forEach((secao) => secao.querySelectorAll('li').forEach((item) => item.remove()));
    return copia.textContent ?? '';
  });
}

/** Código interno (MAIUSCULAS_COM_SUBLINHADO) só pode aparecer no trecho "código — nome" das modalidades. */
export async function esperarSemCodigoInternoForaDasModalidades(page: Page): Promise<void> {
  const itens = await modalidadesDoComprovante(page).getByRole('listitem').allInnerTexts();
  expect(await textoForaDasModalidades(page)).not.toMatch(/[A-Z]+_[A-Z_]+/);
  for (const item of itens) {
    expect(item.trim()).toMatch(/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)* — \S/);
  }
}

export async function obterAutorizacao(resposta: Response): Promise<string> {
  const autorizacao = (await resposta.request().allHeaders())['authorization'];
  if (!autorizacao?.startsWith('Bearer ')) throw new Error('A sessão não enviou autorização.');
  return autorizacao;
}
