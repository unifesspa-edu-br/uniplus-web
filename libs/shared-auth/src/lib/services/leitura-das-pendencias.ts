import { HttpClient } from '@angular/common/http';
import {
  comRecusaDePermissaoTratadaNaChamada,
  withVendorMime,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import type { AceitePendente } from '../models/aceite-pendente.model';

export function leituraDasPendencias(
  http: HttpClient,
  basePath: string,
): Promise<ApiResult<readonly AceitePendente[]>> {
  return firstValueFrom(
    http.get<ApiResult<readonly AceitePendente[]>>(
      `${basePath}/api/autorizacao/aceites-pendentes`,
      { context: withVendorMime('aceite-pendente', 1, comRecusaDePermissaoTratadaNaChamada()) },
    ),
  );
}
