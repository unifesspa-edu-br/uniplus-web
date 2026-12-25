import { HttpHeaders, HttpResponse } from '@angular/common/http';
import type { SignedUploadClient } from '@uniplus/shared-core/http';
import { of } from 'rxjs';

/** O armazenamento aceita o PUT na hora; com `etag` nulo, a resposta vem sem o cabeçalho. */
export function armazenamentoSimulado(
  etag: string | null = 'etag-do-arquivo',
  aoEnviar: () => void = () => undefined,
): SignedUploadClient {
  const headers = new HttpHeaders(etag === null ? {} : { ETag: etag });
  return {
    enviar: () => {
      aoEnviar();
      return of(new HttpResponse({ status: 200, headers }));
    },
  } as unknown as SignedUploadClient;
}
