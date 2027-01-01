import { HttpHeaders } from '@angular/common/http';
import { apiFailure } from '@uniplus/shared-core/http';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { EnviosDaAgenda } from './envios-da-agenda';

describe('envio das faltas', () => {
  it.each([1, 2])('descreve e descarta o envio incerto de %i pessoas', async (quantidade) => {
    const envios = new EnviosDaAgenda();
    const pessoas = Array.from({ length: quantidade }, (_, i) => ({
      convocacaoId: `${i}`,
      chamadaId: 'c',
      numeroInscricao: `${i}`,
    }));
    const enviado = {
      local: { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' },
      alvo: { chamadaId: 'c', pessoas },
      pedido: { sessoes: [] },
    };
    const falha = apiFailure(
      { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
      503,
      new HttpHeaders(),
    );
    await envios.faltas.enviar(enviado, enviado.pedido, () => of(falha));
    expect(envios.faltas.aviso()).toContain(
      quantidade === 1 ? 'falta de 1 pessoa' : 'falta de 2 pessoas',
    );
    envios.descartar();
    expect(envios.faltas.retido()).toBeNull();
  });
});
