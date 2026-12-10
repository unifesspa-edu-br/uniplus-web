import { TestRequest } from '@angular/common/http/testing';

const recusa = {
  status: 503,
  code: 'uniplus.concorrencia.espera_esgotada',
  title: 'Espera esgotada',
  type: 'about:blank',
  detail: 'Detalhe',
  traceId: '',
};

export function recusarPorEspera(pedido: TestRequest): void {
  pedido.flush(recusa, {
    status: 503,
    statusText: 'Recusado',
    headers: { 'Content-Type': 'application/problem+json' },
  });
}
