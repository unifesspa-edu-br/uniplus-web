/**
 * Depois de fechado um menu de navegação (WCAG 2.4.3): o foco volta ao botão que o abriu ou, se ele já
 * não o recebe, como em tela alargada, vai aonde quem chama indicar. Foco que a página levou a outro
 * lugar fica.
 */
export function devolverOFocoDoMenu(
  botao: HTMLElement,
  semOBotao: () => void,
  gaveta?: Element,
): void {
  const documento = botao.ownerDocument;
  const semLugar = () =>
    documento.activeElement === documento.body || !!gaveta?.contains(documento.activeElement);
  if (!semLugar()) return;
  botao.focus();
  if (semLugar()) semOBotao();
}
