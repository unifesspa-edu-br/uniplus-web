import type { HttpTestingController } from '@angular/common/http/testing';
import { snapshotVigente } from '../../processo-seletivo/notas-do-enem/notas-do-enem.testing';

export function responderSnapshotDoProcesso(http: HttpTestingController, processoId: string): void {
  http
    .expectOne({
      method: 'GET',
      url: `/api/selecao/processos-seletivos/${processoId}/snapshot-vigente`,
    })
    .flush(snapshotVigente());
}
