import { expect } from '@playwright/test';

export function conferirCodigosDosTermos(
  exibidos: readonly string[],
  esperados: readonly string[],
  ausentes: readonly string[],
): void {
  for (const codigo of esperados) {
    expect(exibidos, `Termo esperado não exibido: ${codigo}`).toContain(codigo);
  }
  for (const codigo of ausentes) {
    expect(exibidos, `Termo indevido exibido: ${codigo}`).not.toContain(codigo);
  }
}
