import { expect, type Locator, type Page } from '@playwright/test';
import { medirCobertura } from './tempo-da-cobertura';

async function coordenadas(controle: Locator): Promise<number[][]> {
  const limites = await controle.evaluate((el) => {
    const caixa = el.getBoundingClientRect();
    return [
      Math.max(0, caixa.left),
      Math.min(innerWidth, caixa.right),
      Math.max(0, caixa.top),
      Math.min(innerHeight, caixa.bottom),
    ];
  });
  return pontosVisiveis(limites);
}

function pontosVisiveis([esquerda, direita, cima, baixo]: number[]): number[][] {
  if (direita <= esquerda || baixo <= cima) return [];
  const margemX = Math.min(1, (direita - esquerda) / 4);
  const margemY = Math.min(1, (baixo - cima) / 4);
  const x = [esquerda + margemX, direita - margemX];
  const y = [cima + margemY, baixo - margemY];
  return [
    [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2],
    [x[0], y[0]],
    [x[1], y[0]],
    [x[0], y[1]],
    [x[1], y[1]],
  ];
}

function pontoCoberto(el: Element, [x, y]: number[]) {
  const topo = document.elementFromPoint(x, y);
  return {
    x,
    y,
    atingiu: !!topo && (el.contains(topo) || topo.contains(el)),
    topo: topo && {
      tag: topo.tagName.toLowerCase(),
      classe: topo.getAttribute('class'),
      texto: topo.closest('tbody') ? '[dados protegidos]' : topo.textContent?.trim().slice(0, 30),
      caixa: topo.getBoundingClientRect().toJSON(),
    },
  };
}

async function conferirControle(controle: Locator): Promise<void> {
  await controle.scrollIntoViewIfNeeded();
  await controle.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
  const coordenadasVisiveis = await coordenadas(controle);
  const nome = (await controle.ariaSnapshot()).split('\n')[0];
  expect(
    coordenadasVisiveis.length,
    `Controle ${nome} sem pontos na janela visível`,
  ).toBeGreaterThan(0);
  await medirCobertura('pontos do controle', () =>
    verificarPontos(controle, coordenadasVisiveis, nome),
  );
}

async function verificarPontos(controle: Locator, coordenadasVisiveis: number[][], nome: string) {
  const pontos = await Promise.all(
    coordenadasVisiveis.map((ponto) => controle.evaluate(pontoCoberto, ponto)),
  );
  const tag = await controle.evaluate((el) => el.tagName.toLowerCase());
  const caixa = await controle.boundingBox();
  expect(
    pontos.filter((ponto) => !ponto.atingiu),
    `Controle ${tag} ${nome}, caixa ${JSON.stringify(caixa)}; pontos e elementos superiores`,
  ).toEqual([]);
}

export async function conferirCoberturaDosControles(page: Page): Promise<void> {
  const controles = page
    .locator('sel-inscricoes-do-processo')
    .locator(
      'a[href], button:not(:disabled), select:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled)',
    );
  const visiveis = [];
  for (const controle of await controles.all())
    if (await controle.isVisible()) visiveis.push(controle);
  expect(visiveis.length, 'Nenhum controle operável visível encontrado').toBeGreaterThan(0);
  for (const controle of visiveis) await conferirControle(controle);
}
