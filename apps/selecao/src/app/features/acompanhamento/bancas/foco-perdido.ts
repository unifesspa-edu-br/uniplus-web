/** No início da página, ou ainda num botão da janela que acabou de fechar. */
export function focoPerdido(): boolean {
  const ativo = document.activeElement;
  return ativo === document.body || !!ativo?.closest('dialog:not([open])');
}
