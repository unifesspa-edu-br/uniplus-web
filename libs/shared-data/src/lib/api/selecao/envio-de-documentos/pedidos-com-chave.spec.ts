import { HttpHeaders, type HttpContext } from '@angular/common/http';
import { apiFailure, type ProblemDetails } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { PedidosComChave } from './pedidos-com-chave';

const SEM_RESPOSTA: ProblemDetails = {
  type: 'about:blank',
  title: 'Sem resposta',
  status: 0,
  detail: 'Sem resposta.',
  code: 'uniplus.client.network',
  traceId: 'rastro',
};

describe('PedidosComChave', () => {
  it('mantém a chave na repetição e a troca quando o que se confirma muda', async () => {
    const chaves: (string | null)[] = [];
    const confirmar = vi.fn((_id: string, _etag: string, contexto: HttpContext) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return of(apiFailure(SEM_RESPOSTA, 0, new HttpHeaders()));
    });
    const pedidos = new PedidosComChave({ iniciar: vi.fn(), confirmar });

    await pedidos.confirmar('documento', 'etag-1');
    await pedidos.confirmar('documento', 'etag-1');
    await pedidos.confirmar('documento', 'etag-2');

    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).toBe(chaves[0]);
    expect(chaves[2]).not.toBe(chaves[1]);
  });
});
