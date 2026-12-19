import { describe, expect, it, vi } from 'vitest';
import { EnviosDaDecisao } from './envios-da-decisao';

describe('EnviosDaDecisao', () => {
  it('descarta os dois pedidos', () => {
    const servico = new EnviosDaDecisao();
    const deferimento = vi.spyOn(servico.deferimento, 'descartar');
    const indeferimento = vi.spyOn(servico.indeferimento, 'descartar');
    servico.descartar();
    expect(deferimento).toHaveBeenCalledOnce();
    expect(indeferimento).toHaveBeenCalledOnce();
  });
});
