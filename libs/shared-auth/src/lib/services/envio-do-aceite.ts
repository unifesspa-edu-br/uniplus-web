import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { HttpClient } from '@angular/common/http';
import {
  comRecusaDePermissaoTratadaNaChamada,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import type { AceiteRegistrado } from '../models/aceite-pendente.model';

export function envioDoAceite(
  http: HttpClient,
  basePath: string,
  id: string,
  chave: string,
): Promise<ApiResult<AceiteRegistrado>> {
  return firstValueFrom(
    http.post<ApiResult<AceiteRegistrado>>(
      `${basePath}/api/autorizacao/termos-de-responsabilidade/versoes/${encodeURIComponent(id)}/aceites`,
      null,
      { context: contextoDoAceite(chave) },
    ),
  );
}

function contextoDoAceite(chave: string) {
  return withIdempotencyKey(chave).set(
    RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
    comRecusaDePermissaoTratadaNaChamada().get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA),
  );
}
