import { DestroyRef, Injector, afterNextRender } from '@angular/core';

/**
 * Depois de mostrar a recusa, leva o foco ao primeiro aviso geral ou campo recusado do diálogo.
 * No campo de arquivo, usa o botão visível porque o campo de entrada fica oculto.
 * Com a tela já fechada, não faz nada: a resposta pode chegar depois de a pessoa sair.
 */
export function levarOFocoARecusa(injector: Injector, idDoCorpo: string): void {
  if (injector.get(DestroyRef).destroyed) return;
  afterNextRender(() => focarRecusa(idDoCorpo), { injector });
}

function focarRecusa(idDoCorpo: string): void {
  const recusado = document
    .getElementById(idDoCorpo)
    ?.querySelector<HTMLElement>('[data-recusa-geral], [aria-invalid="true"]');
  const arquivo = recusado?.matches('input[type="file"]')
    ? recusado.closest('ui-file-upload')
    : null;
  const destino = arquivo?.querySelector<HTMLElement>(
    '.uni-uploader__drop:not(:disabled), button[aria-label="Remover arquivo"]:not(:disabled)',
  );
  (destino ?? recusado)?.focus();
}
