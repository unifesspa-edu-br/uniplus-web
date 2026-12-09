export function observarAvisos(tela: HTMLElement): string[] {
  const regioes = tela.querySelectorAll('insc-regiao-de-aviso');
  if (!regioes.length) throw new Error('Região de aviso não encontrada');
  const textos: string[] = [];
  const observador = new MutationObserver((mutacoes) => {
    for (const mutacao of mutacoes)
      for (const no of mutacao.addedNodes)
        if (no instanceof HTMLParagraphElement) textos.push(no.textContent ?? '');
  });
  regioes.forEach((regiao) => observador.observe(regiao, { childList: true, subtree: true }));
  return textos;
}
