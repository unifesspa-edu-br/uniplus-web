import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { conferirDocumento, totalDeVagas } from './conferencia-do-documento';

interface DocumentoPreparado {
  texto: string;
  nome: string;
}

interface Fase {
  tipoFaseCodigo: string;
  inicio: string;
  fim: string;
}

function periodoDoDocumento(texto: string): Fase {
  const documento = JSON.parse(texto) as { cronograma: { fases: Fase[] } };
  const fase = documento.cronograma.fases.find((item) => item.tipoFaseCodigo === 'INSCRICAO');
  if (!fase?.inicio || !fase.fim)
    throw new Error('O cronograma não contém o período de inscrição.');
  return fase;
}

function dataLocal(data: string): string {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(data));
  return partes.replace(' ', 'T');
}

async function preencherPeriodo(pagina: Page, texto: string): Promise<void> {
  const inicio = pagina.getByLabel('Início do período de inscrição');
  const derivado = pagina.getByText('O período de inscrição vem da janela da fase');
  await expect(inicio.or(derivado)).toBeVisible();
  if (await inicio.isVisible()) {
    const fase = periodoDoDocumento(texto);
    await inicio.fill(dataLocal(fase.inicio));
    await pagina.getByLabel('Fim do período de inscrição').fill(dataLocal(fase.fim));
    await pagina.getByRole('button', { name: 'Atualizar checklist' }).click();
  } else {
    await expect(derivado).toBeVisible();
  }
}

async function preencherAto(pagina: Page, texto: string): Promise<void> {
  await expect(pagina.locator('#rev-tipo-ato option[value="EDITAL_ABERTURA"]')).toHaveCount(1);
  await pagina.getByLabel('Tipo de ato').selectOption('EDITAL_ABERTURA');
  await pagina.getByLabel('Órgão', { exact: true }).fill('CEPS');
  await pagina.getByLabel('Série').fill('EDITAL');
  await pagina.getByLabel('Ano', { exact: true }).fill('2026');
  await pagina.getByLabel('Data do ato').fill('2026-12-08');
  await pagina.getByLabel('Assinante').fill('Reitoria de teste');
  await pagina.getByLabel('Número do ato (opcional)').fill('50');
  await preencherPeriodo(pagina, texto);
}

async function conferirConformidade(pagina: Page): Promise<void> {
  await expect(pagina.getByRole('heading', { name: 'Checklist estrutural' })).toBeVisible();
  const painel = pagina.locator('section').filter({
    has: pagina.getByRole('heading', { name: 'Conferência' }),
  });
  await expect(painel.getByText('Nenhuma pendência estrutural.', { exact: false })).toBeVisible({
    timeout: 60_000,
  });
  await expect(
    painel.getByText('Nenhuma obrigatoriedade legal reprovada.', { exact: true }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(painel.locator('.revisao-item--pending')).toHaveCount(0);
}

async function enviarEdital(pagina: Page): Promise<void> {
  const arquivo = process.env['E2E_EDITAL_EM_PDF'];
  if (!arquivo) throw new Error('Informe em E2E_EDITAL_EM_PDF o caminho do edital em PDF.');
  await pagina.locator('#f-file').setInputFiles(arquivo);
  await expect(pagina.getByRole('button', { name: 'Abrir o edital' })).toBeVisible({
    timeout: 120_000,
  });
}

async function publicar(pagina: Page, id: string): Promise<void> {
  const botao = pagina.getByRole('button', { name: 'Publicar', exact: true });
  await expect(botao).toBeEnabled();
  await botao.click();
  const pendencias = pagina.locator('#pendencias-da-publicacao li');
  expect(await pendencias.allTextContents(), 'Pendências para publicar').toEqual([]);
  const dialogo = pagina.getByRole('dialog', {
    name: 'Confirmar a publicação do processo seletivo',
  });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Publicar processo' }).click();
  await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/${id}$`), { timeout: 120_000 });
}

const processos = '/api/selecao/processos-seletivos';
const rascunhos = '/api/selecao/rascunhos-de-processos-seletivos';

function esperarResposta(pagina: Page, caminho: string): Promise<Response> {
  return pagina.waitForResponse(
    (item) => new URL(item.url()).pathname === caminho && item.request().method() === 'GET',
  );
}

async function esperarItens(
  lista: Locator,
  itens: { id: string }[],
  caminho: string,
): Promise<void> {
  await expect(lista).toBeVisible();
  if (caminho === rascunhos) await expect(lista).toHaveAttribute('aria-busy', 'false');
  await expect(lista.locator('tbody tr')).toHaveCount(itens.length);
  const prefixo = caminho === rascunhos ? '/processo-seletivo/rascunhos' : '/processo-seletivo';
  for (const item of itens)
    await expect(lista.locator(`a[href="${prefixo}/${item.id}"]`)).toHaveCount(1);
}

async function esperarPagina(
  lista: Locator,
  resposta: Response,
  caminho: string,
): Promise<boolean> {
  expect(resposta.status()).toBe(200);
  const itens = (await resposta.json()) as { id: string }[];
  if (caminho === rascunhos && itens.length === 0) {
    await expect(lista).toHaveCount(0);
    return false;
  }
  await esperarItens(lista, itens, caminho);
  return true;
}

async function procurarNasPaginas(
  lista: Locator,
  alvo: Locator,
  resposta: Response,
  caminho: string,
): Promise<void> {
  const proximo = lista.getByRole('button', { name: 'Próximo', exact: true });
  while (await esperarPagina(lista, resposta, caminho)) {
    if ((await alvo.count()) || !(await proximo.isEnabled())) return;
    const seguinte = esperarResposta(lista.page(), caminho);
    await proximo.click();
    resposta = await seguinte;
  }
}

async function abrirGestao(pagina: Page): Promise<[Response, Response]> {
  const respostaRascunhos = esperarResposta(pagina, rascunhos);
  const respostaProcessos = esperarResposta(pagina, processos);
  await pagina.goto('/processo-seletivo');
  return Promise.all([respostaRascunhos, respostaProcessos]);
}

async function conferirGestao(pagina: Page, nome: string, id: string): Promise<void> {
  const [respostaRascunhos, respostaProcessos] = await abrirGestao(pagina);
  const lista = pagina.getByRole('region', { name: 'Processos Seletivos', exact: true });
  const linha = lista.getByRole('row').filter({ hasText: nome });
  await procurarNasPaginas(lista, linha, respostaProcessos, processos);
  await expect(linha).toContainText('Publicado');
  await expect(linha.getByRole('link', { name: `Abrir ${nome}` })).toHaveAttribute(
    'href',
    `/processo-seletivo/${id}`,
  );
  const listaRascunhos = pagina.getByRole('region', { name: 'Rascunhos importados' });
  const link = listaRascunhos.getByRole('link', { name: nome, exact: true });
  await procurarNasPaginas(listaRascunhos, link, respostaRascunhos, rascunhos);
  await expect(link).toHaveCount(0);
}

function linkDoEdital(portal: Page, nome: string): Locator {
  return portal.getByRole('link', { name: `Ver edital — ${nome} (abre em nova aba)` });
}

async function buscarNoPortal(portal: Page, nome: string): Promise<void> {
  await portal.goto(`${process.env['E2E_PORTAL_URL'] ?? 'http://localhost:4202'}/processos`);
  await portal.getByRole('searchbox', { name: 'Buscar por edital ou título' }).fill(nome);
  await expect(portal.getByRole('heading', { name: nome, exact: true })).toBeVisible();
  await expect(linkDoEdital(portal, nome)).toBeVisible();
}

async function conferirEditalPublico(portal: Page, nome: string): Promise<void> {
  const link = linkDoEdital(portal, nome);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('href', /^https?:\/\//);
  const edital = await portal.request.get(String(await link.getAttribute('href')));
  expect(edital.status()).toBe(200);
  expect(edital.headers()['content-type']).toContain('application/pdf');
  const arquivo = process.env['E2E_EDITAL_EM_PDF'];
  if (!arquivo) throw new Error('Informe em E2E_EDITAL_EM_PDF o caminho do edital em PDF.');
  const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
  expect(hash(await edital.body())).toBe(hash(await readFile(arquivo)));
}

async function conferirVagasNoPortal(portal: Page, nome: string, texto: string): Promise<void> {
  const cartao = portal.getByRole('listitem').filter({
    has: portal.getByRole('heading', { name: nome, exact: true }),
  });
  await expect(
    cartao.getByText(`Vagas: ${totalDeVagas(texto).toLocaleString('pt-BR')}`, { exact: true }),
  ).toBeVisible();
}

async function conferirPortal(pagina: Page, nome: string, texto: string): Promise<void> {
  const portal = await pagina.context().newPage();
  try {
    // O edital chega ao acesso público depois da publicação, em segundo plano.
    await expect(() => buscarNoPortal(portal, nome)).toPass({ timeout: 120_000 });
    await conferirVagasNoPortal(portal, nome, texto);
    await conferirEditalPublico(portal, nome);
  } finally {
    await portal.close();
  }
}

export async function publicarEConferir(
  pagina: Page,
  documento: DocumentoPreparado,
  id: string,
): Promise<void> {
  await expect(pagina.getByRole('heading', { name: documento.nome, level: 1 })).toBeVisible();
  await expect(pagina.getByRole('heading', { name: 'Publicação', exact: true })).toBeVisible();
  await conferirDocumento(pagina, documento.texto);
  await enviarEdital(pagina);
  await preencherAto(pagina, documento.texto);
  await conferirConformidade(pagina);
  await publicar(pagina, id);
  await conferirGestao(pagina, documento.nome, id);
  await conferirPortal(pagina, documento.nome, documento.texto);
}
