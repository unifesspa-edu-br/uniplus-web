import type { TelaAberta } from './notas-do-enem.testing';

/** Os elementos da tela de importação do retorno e as escolhas que a pessoa faz nela. */
export function secaoDaImportacao({ host }: TelaAberta): HTMLElement {
  const secao = host.querySelector<HTMLElement>('sel-importacao-de-notas');
  if (secao === null) throw new Error('A seção de importação não foi renderizada.');
  return secao;
}

export function botaoDeImportar(tela: TelaAberta): HTMLButtonElement {
  const botao = Array.from(secaoDaImportacao(tela).querySelectorAll('button')).find((b) =>
    ['Importar notas', 'Importando…'].includes(b.textContent?.trim() ?? ''),
  );
  if (botao === undefined) throw new Error('O botão de importação não foi renderizado.');
  return botao;
}

export function campoDaParte(tela: TelaAberta): HTMLSelectElement | null {
  return secaoDaImportacao(tela).querySelector<HTMLSelectElement>('#notas-parte-retorno');
}

export function escolherParte(tela: TelaAberta, numero: number): void {
  const campo = campoDaParte(tela);
  if (campo === null) throw new Error('O campo da parte não foi renderizado.');
  campo.value = String(numero);
  campo.dispatchEvent(new Event('change'));
  tela.fixture.detectChanges();
}

export function escolherLeiaute(tela: TelaAberta, chave = 'RETORNO_20|v1'): void {
  const campo = secaoDaImportacao(tela).querySelector<HTMLSelectElement>('#notas-leiaute-retorno');
  if (campo === null) throw new Error('O seletor de leiaute não foi renderizado.');
  campo.value = chave;
  campo.dispatchEvent(new Event('change'));
}

export function escolherArquivo(tela: TelaAberta, nome = 'retorno.txt'): void {
  const campo = secaoDaImportacao(tela).querySelector<HTMLInputElement>('input[type="file"]');
  if (campo === null) throw new Error('O campo de arquivo não foi renderizado.');
  const arquivo = new File(['conteúdo sintético'], nome, { type: 'text/plain' });
  Object.defineProperty(campo, 'files', { value: [arquivo], configurable: true });
  campo.dispatchEvent(new Event('change'));
  tela.fixture.detectChanges();
}
