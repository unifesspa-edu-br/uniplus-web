import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';

import type { ChamadaDoResultado } from './resultado-preliminar.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

/** O endereço do resultado preliminar de uma chamada e do que fica abaixo dele. */
export function rotaDoResultado(
  basePath: string,
  { processoId, faseId, chamadaId, produtoId }: ChamadaDoResultado,
  ...resto: readonly string[]
): string {
  const chamada = ['fases', faseId, 'chamadas', chamadaId, 'produtos', produtoId];
  const rotas = rotasDoProcesso(basePath);
  return rotas.doProcesso(processoId, ...chamada, 'resultado-preliminar', ...resto);
}

/** Os resultados preliminares por chamada das fases em que a conta pode publicar. */
export function resultadosPreliminaresRequest(
  basePath: string,
  processoId: string,
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(processoId, 'resultados-preliminares'),
    context: withVendorMime('resultados-preliminares-do-processo', 1),
  };
}

/** Os nomes dos dados que a política de divulgação cita só pelo código. */
export function camposDeDivulgacaoRequest(basePath: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doCatalogo('campos-divulgacao'),
    context: withVendorMime('campo-divulgacao', 1),
  };
}

/**
 * A conferência do resultado de uma chamada. A tela pede ao abrir, por botão e ao confirmar a
 * publicação, nunca em repetição automática.
 */
export function conferenciaDoResultadoPreliminarRequest(
  basePath: string,
  chamada: ChamadaDoResultado,
): HttpResourceRequest {
  return {
    url: rotaDoResultado(basePath, chamada),
    context: withVendorMime('resultado-preliminar-da-chamada', 1),
  };
}

/** As pessoas da chamada, por cursor. Cada leitura fica no registro de acessos. */
export function pessoasDoResultadoPreliminarRequest(
  basePath: string,
  chamada: ChamadaDoResultado,
  pagina: JanelaDaPagina = {},
): HttpResourceRequest {
  return {
    url: rotaDoResultado(basePath, chamada, 'pessoas'),
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('pessoas-do-resultado-preliminar', 1),
  };
}
