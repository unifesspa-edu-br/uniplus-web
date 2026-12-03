import type { Locator, Page, TestInfo } from '@playwright/test';

function dados(el: Element) {
  const { left, right, width } = el.getBoundingClientRect();
  const { overflowX, minWidth, whiteSpace, width: widthCss } = getComputedStyle(el);
  const texto = (el.textContent ?? '').trim().slice(0, 40);
  const posicao = { left, right, width };
  const css = { overflowX, minWidth, whiteSpace, widthCss };
  return {
    tag: el.tagName.toLowerCase(),
    classe: el.getAttribute('class') ?? '',
    ...posicao,
    ...css,
    texto: el.closest('tbody') || el.querySelector('tbody') ? '[dados protegidos]' : texto,
  };
}

async function medirAncestrais(regiao: Locator) {
  const elementos = [await regiao.evaluate(dados)];
  let atual = regiao;
  while (elementos.at(-1)?.tag !== 'body') {
    atual = atual.locator('xpath=..');
    elementos.push(await atual.evaluate(dados));
  }
  return elementos;
}

async function medirDescendentes(regiao: Locator) {
  const elementos = await Promise.all(
    (await regiao.locator('*').all()).map((el) => el.evaluate(dados)),
  );
  return elementos.sort((a, b) => b.right - a.right).slice(0, 5);
}

export async function anexarGeometriaDaLista(page: Page, info: TestInfo): Promise<void> {
  const regiao = page.getByRole('region', { name: 'Lista de inscrições' });
  const ancestrais = await medirAncestrais(regiao);
  const descendentes = await medirDescendentes(regiao);
  const json = JSON.stringify({ ancestrais, descendentes });
  globalThis.console.log(`GEOMETRIA ${json}`);
  const largura = await page.evaluate(() => innerWidth);
  await info.attach(`geometria-da-lista-${largura}`, {
    body: json,
    contentType: 'application/json',
  });
}

async function medirTextos(elemento: Locator) {
  return elemento.evaluate((el) =>
    Array.from(el.childNodes)
      .filter((no) => no.nodeType === Node.TEXT_NODE)
      .map((no) => {
        const faixa = document.createRange();
        faixa.selectNodeContents(no);
        const { left, right } = faixa.getBoundingClientRect();
        return { left, right, texto: (no.textContent ?? '').trim().slice(0, 40) };
      }),
  );
}

function identificacaoDoElemento(el: Element) {
  const { left, right } = el.getBoundingClientRect();
  const pai = el.parentElement;
  return {
    tag: el.tagName.toLowerCase(),
    classe: el.getAttribute('class') ?? '',
    left,
    right,
    pai: pai ? `${pai.tagName.toLowerCase()}.${Array.from(pai.classList).join('.')}` : '',
    protegido: Boolean(el.closest('tbody') || el.querySelector('tbody')),
    texto: (el.textContent ?? '').trim().slice(0, 40),
  };
}

async function propriedadesDoElemento(elemento: Locator) {
  const dados = await elemento.evaluate(identificacaoDoElemento);
  const estilo = await elemento.evaluate((el) => {
    const { whiteSpace, overflowWrap, minWidth, display } = getComputedStyle(el);
    return { whiteSpace, overflowWrap, minWidth, display };
  });
  return { ...dados, ...estilo };
}

async function medirConteudo(elemento: Locator) {
  const dados = await propriedadesDoElemento(elemento);
  const textos = await medirTextos(elemento);
  const pai = `${dados.tag}.${dados.classe.trim().split(/\s+/).filter(Boolean).join('.')}`;
  return [dados, ...textos.map((texto) => ({ ...dados, ...texto, tag: '#text', pai }))].map(
    (no) => ({ ...no, texto: no.protegido ? '[dados protegidos]' : no.texto }),
  );
}

async function conteudoQueExcedeCartao(regiao: Locator) {
  const caixa = await regiao.locator('tbody tr').first().boundingBox();
  if (!caixa) throw new Error('Cartão não visível.');
  const limiteDoCartao = caixa.x + caixa.width;
  const elementos = [regiao, ...(await regiao.locator('*').all())];
  const nos = await Promise.all(elementos.map(medirConteudo));
  const excedentes = nos.flat().filter((no) => no.right > limiteDoCartao + 1);
  return { limiteDoCartao, excedentes };
}

export async function anexarExcessoDoCartao(page: Page, info: TestInfo): Promise<void> {
  const regiao = page.getByRole('region', { name: 'Lista de inscrições' });
  const dados = await conteudoQueExcedeCartao(regiao);
  const json = JSON.stringify(dados);
  globalThis.console.log(`EXCEDE_CARTAO ${json}`);
  const largura = await page.evaluate(() => innerWidth);
  await info.attach(`excede-cartao-${largura}`, { body: json, contentType: 'application/json' });
}
