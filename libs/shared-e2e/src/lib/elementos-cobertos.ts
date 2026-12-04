import type { Page } from '@playwright/test';

const BOTOES = '[vw-access-button], .uni-back-to-top.is-visible';
const CONTEUDO =
  'p, a, button, h1, h2, h3, h4, h5, h6, [aria-disabled="true"], input, select, textarea, td, th, [tabindex]:not([tabindex="-1"])';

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

async function caixasDosBotoes(page: Page): Promise<Caixa[]> {
  return page
    .locator(BOTOES)
    .evaluateAll((botoes) =>
      botoes
        .filter((botao) => botao.checkVisibility())
        .map((botao) => botao.getBoundingClientRect().toJSON()),
    );
}

function medirCandidatos(elementos: Element[], botoes: string): Candidato[] {
  return elementos
    .filter((el) => el.checkVisibility() && !el.closest(botoes))
    .map((el) => {
      const intervalo = document.createRange();
      intervalo.selectNodeContents(el);
      const texto = intervalo.getBoundingClientRect();
      return {
        caixa: (texto.width > 0 ? texto : el.getBoundingClientRect()).toJSON(),
        descricao: el.outerHTML.slice(0, 160),
      };
    });
}

async function candidatosDaPagina(
  page: Page,
  regiao: string,
  somenteFoco: boolean,
): Promise<Candidato[]> {
  const seletor = somenteFoco ? ':focus' : `${regiao} :is(${CONTEUDO})`;
  return page.locator(seletor).evaluateAll(medirCandidatos, BOTOES);
}

export async function elementosCobertos(
  page: Page,
  regiao: string,
  somenteFoco = false,
): Promise<string[]> {
  const botoes = await caixasDosBotoes(page);
  const candidatos = await candidatosDaPagina(page, regiao, somenteFoco);
  return candidatos
    .filter(
      ({ caixa }) =>
        caixa.width > 0 && caixa.height > 0 && botoes.some((botao) => cruza(caixa, botao)),
    )
    .map(({ descricao }) => descricao);
}
