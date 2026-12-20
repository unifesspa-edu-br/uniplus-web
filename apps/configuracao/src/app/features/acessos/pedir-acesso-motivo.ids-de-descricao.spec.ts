import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dublesDoPedirAcesso, montarPedirAcesso } from './pedir-acesso.page.testing';

describe('descrição do prazo sugerido', () => {
  const dubles = dublesDoPedirAcesso();
  beforeEach(() => vi.resetAllMocks());

  it('associa a dica e acrescenta o erro quando a data é inválida', async () => {
    const { host, digitar, enviar } = await montarPedirAcesso(dubles);
    const campo = host.querySelector('input[formcontrolname="validaAteSugerida"]');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-pedir-validaAteSugerida-dica');
    digitar('input[formcontrolname="validaAteSugerida"]', '2020-01-01');
    await enviar();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-pedir-validaAteSugerida-dica cfg-pedir-validaAteSugerida-erro',
    );
  });
});
