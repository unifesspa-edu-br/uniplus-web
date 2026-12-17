/**
 * Depois de uma recusa, leva o foco ao primeiro aviso geral ou, sem ele, ao primeiro campo
 * recusado do diálogo, para quem usa leitor de tela ou teclado perceber a recusa. Só o aviso geral
 * e o campo marcado como inválido recebem o foco.
 */
export function levarOFocoARecusa(idDoCorpo: string): void {
  document
    .getElementById(idDoCorpo)
    ?.querySelector<HTMLElement>('[data-recusa-geral], [aria-invalid="true"]')
    ?.focus();
}
