import type { Signal } from '@angular/core';
import { bloqueioComMotivo } from '../wizard/shared/bloqueio-com-motivo';
import type { PublicacoesDoProcesso } from './publicacoes-do-processo.service';

export const ID_PROCESSO_FALHA = 'pub-page-processo-falha';
export const ID_PROCESSO_LENDO = 'pub-page-processo-lendo';
export const ID_RASCUNHO = 'pub-page-rascunho';
export const ID_TIPOS_FALHA = 'pub-page-tipos-falha';
export const ID_TIPOS_LENDO = 'pub-page-tipos-lendo';
export const TEXTO_TIPOS_LENDO = 'Aguarde a lista de tipos de documento carregar.';

function razoesDoProcesso(publicacoes: PublicacoesDoProcesso, emRascunho: Signal<boolean>) {
  return [
    { ativa: () => publicacoes.processo().estado === 'falha', valor: ID_PROCESSO_FALHA },
    { ativa: () => publicacoes.processo().estado !== 'lido', valor: ID_PROCESSO_LENDO },
    { ativa: () => emRascunho(), valor: ID_RASCUNHO },
  ];
}

function razoesDosTipos(publicacoes: PublicacoesDoProcesso) {
  return [
    { ativa: () => publicacoes.tipos().estado === 'falha', valor: ID_TIPOS_FALHA },
    { ativa: () => publicacoes.tipos().estado !== 'lido', valor: ID_TIPOS_LENDO },
  ];
}

export function bloqueioDePublicarDocumento(
  publicacoes: PublicacoesDoProcesso,
  emRascunho: Signal<boolean>,
) {
  return bloqueioComMotivo([
    ...razoesDoProcesso(publicacoes, emRascunho),
    ...razoesDosTipos(publicacoes),
  ]);
}
