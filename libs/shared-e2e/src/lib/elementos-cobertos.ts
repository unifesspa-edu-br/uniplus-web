import type { Page } from '@playwright/test';

const BOTOES = '[vw-access-button], .uni-back-to-top.is-visible';
const CONTEUDO =
  'p, label, a, button, h1, h2, h3, h4, h5, h6, [aria-disabled="true"], input, select, textarea, td, th, span.field__error, small.field__error, p.field__error, .field__error span, .field__error code, [tabindex]:not([tabindex="-1"])';

type Caixa = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
};
type Candidato = { caixa: Caixa; descricao: string };

function cruza(primeira: Caixa, segunda: Caixa): boolean {
  return (
    primeira.left < segunda.right &&
    primeira.right > segunda.left &&
    primeira.top < segunda.bottom &&
    primeira.bottom > segunda.top
  );
}

/** Posição e tamanho em pixels, para o relatório dizer onde está o encontro. */
function medidas(caixa: Caixa): string {
  return `[x ${Math.round(caixa.left)}–${Math.round(caixa.right)}, y ${Math.round(caixa.top)}–${Math.round(caixa.bottom)}]`;
}

type MedicaoInicial = { controle: boolean; caixa: Caixa | null; descricao: string };

type Medicoes = { medicoes: (MedicaoInicial | null)[]; caixasDosBotoes: Caixa[] };

type Limite = Pick<Caixa, 'left' | 'right' | 'top' | 'bottom'>;

function limitesVisiveis(elementos: Element[]): Limite[][] {
  return elementos.map((elemento) => {
    const limites = [{ left: 0, top: 0, right: innerWidth, bottom: innerHeight }];
    for (let pai = elemento.parentElement; pai; pai = pai.parentElement) {
      const estilo = getComputedStyle(pai);
      const caixa = pai.getBoundingClientRect();
      const left = estilo.overflowX === 'visible' ? -Infinity : caixa.left + pai.clientLeft;
      const top = estilo.overflowY === 'visible' ? -Infinity : caixa.top + pai.clientTop;
      const right = estilo.overflowX === 'visible' ? Infinity : left + pai.clientWidth;
      const bottom = estilo.overflowY === 'visible' ? Infinity : top + pai.clientHeight;
      limites.push({ left, top, right, bottom });
    }
    return limites;
  });
}

function recortar(caixa: Caixa, limite: Limite): Caixa {
  const left = Math.max(caixa.left, limite.left),
    right = Math.min(caixa.right, limite.right);
  const top = Math.max(caixa.top, limite.top),
    bottom = Math.min(caixa.bottom, limite.bottom);
  return {
    left,
    right,
    top,
    bottom,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

function medirElementos(elementos: Element[], botoes: string): Medicoes {
  const caixasDosBotoes = Array.from(document.querySelectorAll(botoes))
    .filter((botao) => botao.checkVisibility())
    .map((botao) => botao.getBoundingClientRect().toJSON());
  const medicoes = elementos.map((elemento) => {
    if (!elemento.checkVisibility() || elemento.closest(botoes)) return null;
    const controle = elemento.matches('a, button, input, select, textarea');
    const caixa = controle ? elemento.getBoundingClientRect().toJSON() : null;
    return { controle, caixa, descricao: elemento.outerHTML.slice(0, 160) };
  });
  return { medicoes, caixasDosBotoes };
}

const retangulosDosTextos = (elementos: Element[]): Caixa[][] =>
  elementos.map((elemento) => {
    const textos = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
    const caixas = Array<Caixa>(),
      faixa = new Range();
    while (textos.nextNode()) {
      const pai = textos.currentNode.parentElement;
      const opcoes = { opacityProperty: true, visibilityProperty: true };
      if (!pai?.checkVisibility(opcoes) || pai.closest('.sr-only')) continue;
      faixa.selectNodeContents(textos.currentNode);
      for (const caixa of faixa.getClientRects())
        if (caixa.width > 0 && caixa.height > 0) caixas.push(caixa.toJSON());
    }
    return caixas;
  });

function unirCaixas(caixas: Caixa[]): Caixa {
  if (!caixas.length) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  const limites = caixas.reduce<Pick<Caixa, 'left' | 'right' | 'top' | 'bottom'>>(
    (uniao, caixa) => ({
      left: Math.min(uniao.left, caixa.left),
      right: Math.max(uniao.right, caixa.right),
      top: Math.min(uniao.top, caixa.top),
      bottom: Math.max(uniao.bottom, caixa.bottom),
    }),
    caixas[0],
  );
  return { ...limites, width: limites.right - limites.left, height: limites.bottom - limites.top };
}

async function candidatosDaPagina(page: Page, regiao: string, somenteFoco: boolean) {
  const elementos = page.locator(somenteFoco ? ':focus' : `${regiao} :is(${CONTEUDO})`);
  const { medicoes, caixasDosBotoes: botoes } = await elementos.evaluateAll(medirElementos, BOTOES);
  const textos = await elementos.evaluateAll(retangulosDosTextos);
  const limites = await elementos.evaluateAll(limitesVisiveis);
  const candidatos = medicoes.flatMap((medicao, indice) => {
    if (!medicao) return [];
    const caixa = limites[indice].reduce(recortar, medicao.caixa ?? unirCaixas(textos[indice]));
    return [{ caixa, descricao: medicao.descricao }];
  });
  return { candidatos, botoes };
}

function descreverCobertura({ caixa, descricao }: Candidato, botoes: Caixa[]): string {
  const sob = botoes.filter((botao) => cruza(caixa, botao)).map(medidas);
  return `${descricao.slice(0, 80)} ${medidas(caixa)} sob ${sob.join('; ')}`;
}

export async function elementosCobertos(
  page: Page,
  regiao: string,
  somenteFoco = false,
): Promise<string[]> {
  const { candidatos, botoes } = await candidatosDaPagina(page, regiao, somenteFoco);
  return candidatos
    .filter(({ caixa }) => caixa.width > 0 && caixa.height > 0)
    .filter(({ caixa }) => botoes.some((botao) => cruza(caixa, botao)))
    .map((candidato) => descreverCobertura(candidato, botoes));
}

export async function elementosNaAlturaDosBotoes(page: Page, regiao: string): Promise<string[]> {
  const { candidatos, botoes } = await candidatosDaPagina(page, regiao, false);
  return candidatos
    .filter(({ caixa }) => caixa.width > 0 && caixa.height > 0)
    .filter(({ caixa }) =>
      botoes.some((botao) => caixa.top < botao.bottom && caixa.bottom > botao.top),
    )
    .map(({ descricao }) => descricao);
}
