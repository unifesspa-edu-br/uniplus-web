import { HttpParams, HttpResourceRequest } from '@angular/common/http';
import {
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
  comRecusaDePermissaoTratadaNaChamada,
} from '@uniplus/shared-core/http';
import type { components } from './schema';

export type ChamadaDto = components['schemas']['ChamadaDto'];
export type ChamadaDetalhadaDto = components['schemas']['ChamadaDetalhadaDto'];
export type AdiamentoDaChamadaDto = components['schemas']['AdiamentoDaChamadaDto'];
export type ConvocacaoDaChamadaDto = components['schemas']['ConvocacaoDaChamadaDto'];

/** A fase do cronograma cujas chamadas se leem, pela identificação dela na versão vigente. */
export interface FaseDeChamadas {
  readonly processoSeletivoId: string;
  readonly faseId: string;
}

export function rotaDasChamadas(basePath: string, fase: FaseDeChamadas): string {
  const processo = encodeURIComponent(fase.processoSeletivoId);
  const idDaFase = encodeURIComponent(fase.faseId);
  return `${basePath}/api/ingresso/processos-seletivos/${processo}/fases/${idDaFase}/chamadas`;
}

/** Chamadas publicadas de uma fase. */
export function chamadasDaFaseRequest(basePath: string, fase: FaseDeChamadas): HttpResourceRequest {
  return {
    url: rotaDasChamadas(basePath, fase),
    context: withVendorMime('chamada-da-fase', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}

/** Uma chamada publicada, com os adiamentos do fim do envio. */
export function chamadaDetalhadaRequest(
  basePath: string,
  fase: FaseDeChamadas,
  chamadaId: string,
): HttpResourceRequest {
  return {
    url: `${rotaDasChamadas(basePath, fase)}/${encodeURIComponent(chamadaId)}`,
    context: withVendorMime('chamada-detalhada', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}

/** Convocações de uma chamada publicada, paginadas por cursor opaco (ADR-0026). */
export function convocacoesDaChamadaRequest(
  rota: FaseDeChamadas & { readonly chamadaId: string },
  basePath: string,
  pagina: JanelaDaPagina = {},
): HttpResourceRequest {
  const chamada = encodeURIComponent(rota.chamadaId);
  return {
    url: `${rotaDasChamadas(basePath, rota)}/${chamada}/convocacoes`,
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('convocacao-da-chamada', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}
