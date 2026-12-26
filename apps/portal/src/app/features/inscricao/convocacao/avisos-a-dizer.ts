import { type Signal, afterRenderEffect, untracked } from '@angular/core';
import type { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

/**
 * O que dizer de uma vez, para um aviso não apagar o outro na mesma região: os que mudaram desde a
 * última vez, sem o que outro deles já diz.
 */
export function avisosADizer(
  atuais: readonly (string | null)[],
  anteriores: readonly (string | null)[],
): string {
  const novos = atuais.flatMap((t, i) => (t !== null && t !== anteriores[i] ? [t] : []));
  return novos.filter((t) => !novos.some((outro) => outro !== t && outro.includes(t))).join(' ');
}

/** Diz ao leitor de tela, a cada renderização, o que mudou nos avisos. Chamar ao construir a página. */
export function anunciarOQueMudar(
  avisos: Signal<readonly (string | null)[]>,
  anuncio: AnunciadorAoLeitorDeTela,
): void {
  let anteriores: readonly (string | null)[] = [];
  afterRenderEffect(() => {
    const atuais = avisos();
    const texto = avisosADizer(atuais, anteriores);
    anteriores = atuais;
    if (texto) untracked(() => anuncio.dizer(texto));
  });
}
