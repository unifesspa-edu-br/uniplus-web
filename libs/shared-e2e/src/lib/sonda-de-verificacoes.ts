import type { Page } from '@playwright/test';

import { INSTALADORES_DA_LEITURA_DE_ESTILO } from './sonda-de-estilo';
import {
  INSTALADORES_DA_LEITURA_DE_ELEMENTOS,
  instalarSonda,
  type InstaladorDaSonda,
  type MedidaDeTipografia,
  type SondaDoNavegador,
} from './sonda-do-navegador';

function instalarMedidaDoTamanhoDaFonte(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.medidaDoTamanhoDaFonte = (element) => {
    const fontSize = parseFloat(getComputedStyle(element).fontSize);
    const expected = sonda.minimumFontSize(element);
    return fontSize < expected ? { kind: 'font-size', actual: fontSize, expected } : null;
  };
}

function instalarMedidaDaAlturaDeLinha(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.medidaDaAlturaDeLinha = (element) => {
    const style = getComputedStyle(element);
    const fontSize = parseFloat(style.fontSize);
    const proporcao = sonda.parseLineHeight(style.lineHeight, fontSize) / fontSize;
    const exigida = !sonda.isInteractive(element) && !sonda.isHeading(element);
    return exigida && proporcao < 1.25
      ? { kind: 'line-height', actual: proporcao, expected: 1.25 }
      : null;
  };
}

function instalarMedidaDoEspacamento(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.medidaDoEspacamento = (element) => {
    const letterSpacing = sonda.parseLength(getComputedStyle(element).letterSpacing);
    return letterSpacing < 0
      ? { kind: 'letter-spacing', actual: letterSpacing, expected: 0 }
      : null;
  };
}

function instalarFalhasDeTipografia(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.falhasDeTipografia = (element, text) => {
    const selector = sonda.selectorFor(element);
    return [
      sonda.medidaDoTamanhoDaFonte(element),
      sonda.medidaDaAlturaDeLinha(element),
      sonda.medidaDoEspacamento(element),
    ]
      .filter((medida): medida is MedidaDeTipografia => medida !== null)
      .map((m) => ({ ...m, selector, text, actual: sonda.round(m.actual) }));
  };
}

function instalarContrasteExigido(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.contrasteExigido = (element, contrastes) => {
    const style = getComputedStyle(element);
    const fontWeight = sonda.parseFontWeight(style.fontWeight);
    const large = sonda.isLargeText(parseFloat(style.fontSize), fontWeight);
    return large ? contrastes.largeTextContrast : contrastes.normalTextContrast;
  };
}

function instalarFalhaDeContraste(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.falhaDeContraste = (element, text, contrastes) => {
    const foreground = sonda.parseColor(getComputedStyle(element).color);
    if (!foreground) return [];
    const expected = sonda.contrasteExigido(element, contrastes);
    const contrast = sonda.contrastRatio(foreground, sonda.effectiveBackground(element));
    if (contrast >= expected) return [];
    const selector = sonda.selectorFor(element);
    return [{ kind: 'contrast', selector, text, actual: sonda.round(contrast), expected }];
  };
}

function instalarFalhasTipograficas(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.falhasTipograficas = (element, contrastes) => {
    const ignorado =
      !sonda.isVisible(element) || sonda.isDisabled(element) || sonda.isIgnoredTextElement(element);
    const text = ignorado ? '' : sonda.ownText(element);
    if (!text) return [];
    return [
      ...sonda.falhasDeTipografia(element, text),
      ...sonda.falhaDeContraste(element, text, contrastes),
    ];
  };
}

function instalarFalhaDeCorteNoEixo(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.falhaDeCorteNoEixo = (element, axis) => {
    const x = axis === 'x';
    const style = getComputedStyle(element);
    const overflow = x ? style.overflowX : style.overflowY;
    const scrollSize = x ? element.scrollWidth : element.scrollHeight;
    const clientSize = x ? element.clientWidth : element.clientHeight;
    const corta = overflow === 'hidden' || overflow === 'clip';
    if (!corta || scrollSize <= clientSize + 1) return [];
    const selector = sonda.selectorFor(element);
    return [{ selector, text: sonda.compactText(element), axis, scrollSize, clientSize }];
  };
}

function instalarFalhasDeCorte(nome: string): void {
  const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
  sonda.falhasDeCorte = (element) => {
    const visivelComTexto =
      sonda.isVisible(element) && sonda.hasOwnText(element) && !sonda.isScreenReaderOnly(element);
    if (!visivelComTexto) return [];
    return [sonda.falhaDeCorteNoEixo(element, 'x'), sonda.falhaDeCorteNoEixo(element, 'y')].flat();
  };
}

/** Depois dos instaladores de leitura de elementos e de estilo. */
export const INSTALADORES_DAS_VERIFICACOES: readonly InstaladorDaSonda[] = [
  instalarMedidaDoTamanhoDaFonte,
  instalarMedidaDaAlturaDeLinha,
  instalarMedidaDoEspacamento,
  instalarFalhasDeTipografia,
  instalarContrasteExigido,
  instalarFalhaDeContraste,
  instalarFalhasTipograficas,
  instalarFalhaDeCorteNoEixo,
  instalarFalhasDeCorte,
];

/** Instala na página a sonda inteira: leitura de elementos, de estilo e as verificações. */
export async function instalarSondaCompleta(page: Page): Promise<void> {
  await instalarSonda(page, [
    ...INSTALADORES_DA_LEITURA_DE_ELEMENTOS,
    ...INSTALADORES_DA_LEITURA_DE_ESTILO,
    ...INSTALADORES_DAS_VERIFICACOES,
  ]);
}
