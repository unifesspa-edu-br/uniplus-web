import type { Signal } from '@angular/core';
import { bloqueioComMotivo } from '../wizard/shared/bloqueio-com-motivo';
import { ESPERA_DOS_TIPOS } from './motivos-de-espera';
import type { PublicacoesDoProcesso } from './publicacoes-do-processo.service';

export const IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR = {
  processoFalha: 'pub-page-processo-falha',
  processoLendo: 'pub-page-processo-lendo',
  rascunho: 'pub-page-rascunho',
  tiposFalha: 'pub-page-tipos-falha',
  tiposLendo: ESPERA_DOS_TIPOS.id,
} as const;

function razoesDoProcesso(publicacoes: PublicacoesDoProcesso, emRascunho: Signal<boolean>) {
  return [
    {
      ativa: () => publicacoes.processo().estado === 'falha',
      valor: IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR.processoFalha,
    },
    {
      ativa: () => publicacoes.processo().estado !== 'lido',
      valor: IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR.processoLendo,
    },
    { ativa: () => emRascunho(), valor: IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR.rascunho },
  ];
}

function razoesDosTipos(publicacoes: PublicacoesDoProcesso) {
  return [
    {
      ativa: () => publicacoes.tipos().estado === 'falha',
      valor: IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR.tiposFalha,
    },
    {
      ativa: () => publicacoes.tipos().estado !== 'lido',
      valor: IDENTIFICADORES_DO_MOTIVO_DE_PUBLICAR.tiposLendo,
    },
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
