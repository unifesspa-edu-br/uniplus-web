export function textoDaTela(raiz: HTMLElement): string {
  return raiz.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

export function botaoComTexto(raiz: HTMLElement, texto: string): HTMLButtonElement {
  const botao = [...raiz.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === texto,
  );
  if (!botao) throw new Error(`não há botão "${texto}" na tela`);
  return botao;
}

export function situacaoDaNovaTentativa(raiz: HTMLElement): string {
  const situacoes = [...raiz.querySelectorAll('ui-situacao-da-nova-tentativa')];
  if (situacoes.length !== 1) throw new Error(`há ${situacoes.length} situações da nova tentativa`);
  return situacoes[0].textContent?.trim() ?? '';
}
