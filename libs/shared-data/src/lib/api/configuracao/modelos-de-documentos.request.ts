import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';

import type { components } from './schema';

export type ModeloPublicoDto = components['schemas']['ModeloPublicoDto'];
export type ArquivoPublicoDto = components['schemas']['ArquivoPublicoDto'];

export function modelosDeDocumentosRequest(basePath: string): HttpResourceRequest {
  return {
    url: `${basePath}/api/configuracao/modelos-documento`,
    context: withVendorMime('modelo-documento', 1),
  };
}
