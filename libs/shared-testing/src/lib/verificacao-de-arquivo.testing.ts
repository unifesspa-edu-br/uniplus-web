import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

/** Com o relógio falso ligado, leva o tempo até a primeira consulta da situação dos arquivos. */
export async function avancarAteAConsultaDaVerificacao(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(1000);
}

export async function aguardarVerificacao(iniciar: () => void): Promise<void> {
  vi.useFakeTimers();
  try {
    iniciar();
    await avancarAteAConsultaDaVerificacao();
    TestBed.tick();
  } finally {
    vi.useRealTimers();
  }
}

/** O documento como o servidor o devolve enquanto verifica o arquivo; o código é de quem chama. */
export function emVerificacao<D, C>(documento: D, codigo: C) {
  return {
    ...documento,
    status: { codigo, rotulo: 'Em verificação' },
    hashSha256: null,
    confirmadoEm: null,
    mensagem: 'Arquivo em verificação.',
  };
}
