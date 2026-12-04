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
      const caixa = el.matches('a, button, input, select, textarea')
        ? el.getBoundingClientRect()
        : intervalo.getBoundingClientRect();
      return {
        caixa: caixa.toJSON(),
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

function descreverCobertura({ caixa, descricao }: Candidato, botoes: Caixa[]): string {
  const sob = botoes.filter((botao) => cruza(caixa, botao)).map(medidas);
  return `${descricao.slice(0, 80)} ${medidas(caixa)} sob ${sob.join('; ')}`;
}

export async function elementosCobertos(
  page: Page,
  regiao: string,
  somenteFoco = false,
): Promise<string[]> {
  const botoes = await caixasDosBotoes(page);
  const candidatos = await candidatosDaPagina(page, regiao, somenteFoco);
  return candidatos
    .filter(({ caixa }) => caixa.width > 0 && caixa.height > 0)
    .filter(({ caixa }) => botoes.some((botao) => cruza(caixa, botao)))
    .map((candidato) => descreverCobertura(candidato, botoes));
}

export async function elementosNaAlturaDosBotoes(page: Page, regiao: string): Promise<string[]> {
  const botoes = await caixasDosBotoes(page);
  const candidatos = await candidatosDaPagina(page, regiao, false);
  return candidatos
    .filter(({ caixa }) => caixa.width > 0 && caixa.height > 0)
    .filter(({ caixa }) =>
      botoes.some((botao) => caixa.top < botao.bottom && caixa.bottom > botao.top),
    )
    .map(({ descricao }) => descricao);
}
