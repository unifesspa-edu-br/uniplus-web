import type { HttpTestingController } from '@angular/common/http/testing';

export function contarConsultasDeModelos(controller: HttpTestingController): number {
  const pedidos = controller.match((pedido) =>
    pedido.url.endsWith('/api/configuracao/modelos-documento'),
  );
  pedidos.filter((pedido) => !pedido.cancelled).forEach((pedido) => pedido.flush([]));
  return pedidos.length;
}

export function responderModelos(controller: HttpTestingController): void {
  contarConsultasDeModelos(controller);
}
