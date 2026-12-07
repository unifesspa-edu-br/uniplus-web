import type { HttpTestingController } from '@angular/common/http/testing';

export function responderModelos(controller: HttpTestingController): void {
  controller
    .match((pedido) => pedido.url.endsWith('/api/configuracao/modelos-documento'))
    .filter((requisicao) => !requisicao.cancelled)
    .forEach((requisicao) => requisicao.flush([]));
}
