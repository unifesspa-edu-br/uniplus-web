declare function deixarSaidaSemPerda(
  fluxos: ReadonlyArray<{ _handle?: { setBlocking?: (bloquear: boolean) => void } } | null>,
): void;

export = deixarSaidaSemPerda;
