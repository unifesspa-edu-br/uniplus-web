import { vi } from 'vitest';

/**
 * Faz o `Intl` responder como um aparelho em outro fuso a quem não diz o fuso que quer. Mudar o `TZ` não
 * serve: o teste roda numa thread, onde ele só vale antes de o processo começar.
 */
export function aparelhoNoFuso(fuso: string): void {
  const Original = Intl.DateTimeFormat;
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locale, opcoes) {
    return new Original(locale, { ...opcoes, timeZone: opcoes?.timeZone ?? fuso });
  });
}
