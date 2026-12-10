import { expect, type Locator, type Page } from '@playwright/test';
import { PDF_MINIMO } from '@uniplus/shared-e2e';

export const ARQUIVO_DE_NOME_LONGO =
  'relacao_de_candidatos_aprovados_na_primeira_chamada_do_processo_seletivo_2027_versao_final_revisada.pdf';

export const NOME_SEM_EXTENSAO = ARQUIVO_DE_NOME_LONGO.replace(/\.pdf$/u, '');
export const ROTULO_DO_ANEXO = `Nome do anexo ${ARQUIVO_DE_NOME_LONGO}`;
export const DICA_DO_ANEXO = `Baixado como “${ARQUIVO_DE_NOME_LONGO}”.`;
export const SELETOR_DA_ENTRADA = '#pub-anexos';
export const SELETOR_DO_RESUMO = '.pub__mensagens li';
export const SELETOR_DA_RECUSA = '.uni-uploader .field__error';

export function campoDoAnexo(pagina: Page): Locator {
  return pagina.getByLabel(ROTULO_DO_ANEXO, { exact: true });
}

interface Excesso {
  readonly elemento: string;
  readonly sobra: number;
}

export async function anexarArquivoDeNomeLongo(pagina: Page, timeout?: number): Promise<void> {
  const entrada = pagina.locator(SELETOR_DA_ENTRADA);
  await expect(entrada).toBeEnabled();
  await entrada.setInputFiles({
    name: ARQUIVO_DE_NOME_LONGO,
    mimeType: 'application/pdf',
    buffer: PDF_MINIMO,
  });
  const campo = campoDoAnexo(pagina);
  await expect(campo).toHaveValue(NOME_SEM_EXTENSAO, { timeout });
}

/**
 * Roda dentro do navegador: não pode usar nada declarado fora dela. A rolagem é conferida até o
 * formulário aberto em janela ou até a seção da retificação: o que está por fora não é da área.
 */
function medirExcessos(textos: Element[], seletorDoConteiner: string): Excesso[] {
  const excessos: Excesso[] = [];
  for (const texto of textos) {
    const limite = texto.closest(seletorDoConteiner)?.getBoundingClientRect().right ?? 0;
    const passou = texto.getBoundingClientRect().right - limite;
    if (passou > 1) excessos.push({ elemento: texto.className, sobra: passou });
    for (let elemento: Element | null = texto; elemento; elemento = elemento.parentElement) {
      const sobra = elemento.scrollWidth - elemento.clientWidth;
      if (sobra > 1) excessos.push({ elemento: elemento.tagName.toLowerCase(), sobra });
      if (elemento.matches('dialog, sel-retificacao-do-processo > *')) break;
    }
  }
  return excessos;
}

export async function sobraHorizontalDe(area: Locator): Promise<number> {
  return area.evaluate((elemento) => elemento.scrollWidth - elemento.clientWidth);
}

export async function conferirExcessosHorizontais(pagina: Page): Promise<void> {
  const seletores = [
    ['.pub__nomes :is(label, .field__hint)', '.field'],
    [SELETOR_DO_RESUMO, '.alert'],
    [SELETOR_DA_RECUSA, '.uni-uploader'],
  ] as const;
  for (const [texto, area] of seletores) {
    expect(await pagina.locator(texto).evaluateAll(medirExcessos, area)).toEqual([]);
  }
}

export async function conferirQueONomeLongoCabe(pagina: Page): Promise<void> {
  await conferirExcessosHorizontais(pagina);
  await expect(pagina.getByText(DICA_DO_ANEXO)).toBeVisible();
  await expect(campoDoAnexo(pagina)).toBeVisible();
}

export async function elementosForaDaArea(area: Locator): Promise<string[]> {
  return area.evaluate((conteiner) => {
    const limite = conteiner.getBoundingClientRect().left + conteiner.clientWidth;
    return Array.from(conteiner.querySelectorAll<HTMLElement>('*'))
      .filter((elemento) => elemento.getBoundingClientRect().right > limite + 1)
      .reverse()
      .slice(0, 30)
      .map(
        (elemento) => `${elemento.tagName.toLowerCase()}#${elemento.id} [${elemento.className}]`,
      );
  });
}
