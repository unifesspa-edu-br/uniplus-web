import { describe, expect, it } from 'vitest';
import { recusaDoPrazoDoEnvio } from './recusa-gravacao-da-inscricao';

describe('recusa do prazo do envio', () => {
  it.each([
    [false, 'O prazo para enviar terminou. Confira o comprovante da última inscrição enviada.'],
    [true, 'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante.'],
  ])('orienta no envio com reenvio igual a %s', (reenvio, texto) => {
    expect(recusaDoPrazoDoEnvio(reenvio).texto).toBe(texto);
  });
});
