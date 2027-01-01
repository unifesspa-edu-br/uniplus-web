import { expect, type Locator, type Page, type Route } from '@playwright/test';
import {
  ITEM_DA_VOTACAO,
  URL_DA_VOTACAO,
  URL_DO_CADASTRO_EM_VOTACAO,
  cadastroComFotos,
  votacaoApurada,
} from '../fixtures/votacao-da-banca';
import { ENDERECO_DOS_ARQUIVOS } from './api-do-cadastro-da-banca';
import { ServidorDaVotacao } from './api-da-votacao';
import { novoSeguravelDaLeitura, segurarLeitura } from './api-do-rascunho-acessivel';

export async function abrirListaDaVotacao(page: Page, servidor = new ServidorDaVotacao()) {
  await servidor.instalar(page);
  await page.goto(URL_DA_VOTACAO);
  await expect(page.getByRole('table')).toBeVisible();
  return servidor;
}

export async function abrirVotacao(page: Page, servidor = new ServidorDaVotacao()) {
  await servidor.instalar(page);
  await page.goto(URL_DO_CADASTRO_EM_VOTACAO);
  await esperarVotacao(page);
  return servidor;
}

export async function esperarVotacao(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 3, name: 'Integrantes' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Dados declarados' })).toBeVisible();
}

export function situacaoDaVotacao(page: Page): Locator {
  return page.locator('sel-situacao-da-votacao').getByRole('status');
}

export function campoEmConsulta(page: Page, rotulo: string): Locator {
  const termo = page.getByRole('term').filter({ hasText: rotulo });
  return page.locator('ui-valor-em-consulta').filter({ has: termo });
}

export function formularioDoVoto(page: Page): Locator {
  return page.locator('sel-formulario-do-voto');
}

export function opcaoDoSentido(page: Page, sentido: 'Favorável' | 'Desfavorável'): Locator {
  return formularioDoVoto(page).getByRole('radio', { name: sentido, exact: true });
}

export function opcaoDoItem(page: Page, resposta: string): Locator {
  const item = formularioDoVoto(page).getByRole('group', { name: ITEM_DA_VOTACAO.texto });
  return item.getByRole('radio', { name: resposta, exact: true });
}

export function campoDaObservacao(page: Page): Locator {
  return formularioDoVoto(page).getByRole('textbox', { name: /Observação/ });
}

/** O controle nativo fica escondido sob a marca desenhada: o clique vai no rótulo. */
export async function preencherVoto(
  page: Page,
  sentido: 'Favorável' | 'Desfavorável',
  observacao = 'Conferido na sessão.',
): Promise<void> {
  await formularioDoVoto(page).getByText(sentido, { exact: true }).click();
  await formularioDoVoto(page).getByText('Atendido', { exact: true }).click();
  await campoDaObservacao(page).fill(observacao);
}

export function botaoDeEncerrar(page: Page): Locator {
  return page.getByRole('button', { name: 'Encerrar votação' });
}

export function confirmacaoDoEncerramento(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Encerrar a votação?' });
}

export async function encerrar(page: Page): Promise<void> {
  await botaoDeEncerrar(page).click();
  await confirmacaoDoEncerramento(page)
    .getByRole('button', { name: 'Encerrar', exact: true })
    .click();
}

export function formularioDoParecer(page: Page): Locator {
  return page.locator('sel-formulario-do-parecer-final');
}

export function campoDoMotivoFinal(page: Page): Locator {
  return formularioDoParecer(page).getByRole('combobox', { name: /Motivo/ });
}

export function campoDaJustificativa(page: Page): Locator {
  return formularioDoParecer(page).getByRole('textbox', { name: /Justificativa/ });
}

export function campoDosItens(page: Page): Locator {
  return formularioDoParecer(page).getByRole('textbox', { name: /Itens do edital/ });
}

/** Um ponto de imagem, no lugar de cada foto do armazenamento. */
const IMAGEM = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==',
  'base64',
);

const ARMAZENAMENTO = `${ENDERECO_DOS_ARQUIVOS}/**`;
const CABECALHOS_DO_ARMAZENAMENTO = { 'access-control-allow-origin': '*' };

function entregarImagem(route: Route): Promise<void> {
  return route.fulfill({
    body: IMAGEM,
    contentType: 'image/png',
    headers: CABECALHOS_DO_ARMAZENAMENTO,
  });
}

async function abrirParecerCom(page: Page): Promise<void> {
  const votacao = votacaoApurada(true);
  const cadastro = cadastroComFotos();
  await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao, cadastro }));
}

export async function abrirParecerComFotos(page: Page): Promise<void> {
  await page.route(ARMAZENAMENTO, entregarImagem);
  await abrirParecerCom(page);
  await expect(page.locator('sel-fotos-do-parecer img')).toHaveCount(3);
}

/**
 * O armazenamento responde 500 para a primeira foto, só quando o teste liberar a resposta; as outras
 * chegam, e a nova tentativa também.
 */
export async function abrirParecerComFotoQueNaoAbre(page: Page): Promise<() => void> {
  const primeiraFoto = novoSeguravelDaLeitura();
  segurarLeitura(primeiraFoto);
  let pedidos = 0;
  await page.route(ARMAZENAMENTO, async (route) => {
    pedidos += 1;
    if (pedidos > 1) return entregarImagem(route);
    await primeiraFoto.espera;
    return route.fulfill({ status: 500, headers: CABECALHOS_DO_ARMAZENAMENTO });
  });
  await abrirParecerCom(page);
  return primeiraFoto.liberar;
}
