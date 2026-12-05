import type { InstaladorDaSonda, SondaDoNavegador } from './sonda-do-navegador';

function instalarLeituraDeMedidas(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.parseFontWeight = (fontWeight) => {
    if (fontWeight === 'normal') return 400;
    if (fontWeight === 'bold') return 700;
    return Number.parseInt(fontWeight, 10) || 400;
  };
  sonda.parseLength = (value) => (value === 'normal' ? 0 : parseFloat(value) || 0);
  sonda.isLargeText = (fontSize, fontWeight) =>
    fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
}

function instalarLeituraDaAlturaDeLinha(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.parseLineHeight = (lineHeight, fontSize) => {
    if (lineHeight === 'normal') return fontSize * 1.2;
    if (lineHeight.endsWith('px')) return parseFloat(lineHeight);
    const numeric = Number(lineHeight);
    return Number.isFinite(numeric) ? numeric * fontSize : fontSize * 1.2;
  };
}

// .tag/.filter-chip__count/.u-eyebrow: rótulos curtos e decorativos (status, contagem, legenda em
// caixa alta), mesmo racional de .card__meta e .u-caption — não são texto de corpo.
function instalarTamanhoMinimoDaFonte(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  const ehRotuloCurto = (element: HTMLElement): boolean =>
    element.matches(
      '.u-caption, .card__meta, .table-responsive__meta, .institutional-bar, .institutional-bar *, .tag, .filter-chip__count, .u-eyebrow',
    );
  sonda.minimumFontSize = (element) => {
    if (ehRotuloCurto(element)) return 12;
    if (sonda.isInteractive(element) || element.matches('th, .u-body-sm, .page-header__desc')) {
      return 14;
    }
    return sonda.isHeading(element) ? 18 : 14;
  };
}

function instalarCanaisParaCor(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.canaisParaCor = (partes, escala) =>
    partes.length >= 3 && partes.every((parte) => Number.isFinite(parte))
      ? {
          r: partes[0] * escala,
          g: partes[1] * escala,
          b: partes[2] * escala,
          a: partes.length >= 4 ? partes[3] : 1,
        }
      : null;
}

function instalarLeituraDeCor(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  const separarCanais = (texto: string): number[] =>
    texto
      .split(/[\s,/]+/)
      .filter((parte) => parte !== '')
      .map((parte) => Number(parte.replace('%', '')));
  sonda.parseColor = (value) => {
    const rgba = value.match(/^rgba?\(([^)]+)\)$/);
    if (rgba) return sonda.canaisParaCor(separarCanais(rgba[1]), 1);
    const srgb = value.match(/^color\(srgb\s+([^)]+)\)$/);
    return srgb ? sonda.canaisParaCor(separarCanais(srgb[1]), 255) : null;
  };
}

function instalarMisturaDeCores(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.blend = (foreground, background) => {
    const alpha = foreground.a + background.a * (1 - foreground.a);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const canal = (frente: number, fundo: number): number =>
      (frente * foreground.a + fundo * background.a * (1 - foreground.a)) / alpha;
    return {
      r: canal(foreground.r, background.r),
      g: canal(foreground.g, background.g),
      b: canal(foreground.b, background.b),
      a: alpha,
    };
  };
}

function instalarFundoDaPagina(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.pageCanvas = () => {
    const tema = document.documentElement.dataset['theme'];
    const canal = tema === 'dark' || tema === 'contrast' ? 0 : 255;
    return { r: canal, g: canal, b: canal, a: 1 };
  };
}

/** Mistura o fundo de cada ancestral, da página até o elemento. */
function instalarFundoEfetivo(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.effectiveBackground = (element) => {
    const ancestrais: Element[] = [];
    for (let atual: Element | null = element; atual; atual = atual.parentElement) {
      ancestrais.unshift(atual);
    }
    return ancestrais.reduce((base, atual) => {
      const fundo = sonda.parseColor(getComputedStyle(atual).backgroundColor);
      return fundo && fundo.a > 0 ? sonda.blend(fundo, base) : base;
    }, sonda.pageCanvas());
  };
}

function instalarLuminanciaRelativa(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.relativeLuminance = (color) => {
    const [r, g, b] = [color.r, color.g, color.b]
      .map((channel) => channel / 255)
      .map((channel) =>
        channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
      );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
}

function instalarRazaoDeContraste(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.contrastRatio = (foreground, background) => {
    const fg = sonda.relativeLuminance(foreground);
    const bg = sonda.relativeLuminance(background);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  };
}

/** Depois dos instaladores de leitura de elementos: estes usam `isInteractive`, `isHeading` e afins. */
export const INSTALADORES_DA_LEITURA_DE_ESTILO: readonly InstaladorDaSonda[] = [
  instalarLeituraDeMedidas,
  instalarLeituraDaAlturaDeLinha,
  instalarTamanhoMinimoDaFonte,
  instalarCanaisParaCor,
  instalarLeituraDeCor,
  instalarMisturaDeCores,
  instalarFundoDaPagina,
  instalarFundoEfetivo,
  instalarLuminanciaRelativa,
  instalarRazaoDeContraste,
];
