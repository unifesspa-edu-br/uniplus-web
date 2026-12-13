export function focarPrimeiraRecusa(raiz: HTMLElement): boolean {
  const elementos = [...raiz.querySelectorAll<HTMLElement>('[data-ordem-da-recusa]')];
  const primeiro = elementos.sort(
    (primeira, segunda) =>
      Number(primeira.dataset['ordemDaRecusa']) - Number(segunda.dataset['ordemDaRecusa']),
  )[0];
  if (!primeiro) return false;
  primeiro.focus();
  if (document.activeElement !== primeiro) return focarItemDoResumo(raiz);
  primeiro.scrollIntoView?.({ block: 'nearest' });
  return true;
}
function focarItemDoResumo(raiz: HTMLElement): boolean {
  const item = raiz.querySelector<HTMLElement>('#resumo-da-falha li');
  if (!item) return false;
  item.tabIndex = -1;
  item.focus();
  return document.activeElement === item;
}

import type { FalhaDaPublicacao } from './falha-local-da-retificacao';
import { CODIGO_FORMULARIO_OBRIGATORIO } from './recusas-de-formulario-obrigatorio';

export function focarRecusaDeFormulario(
  problema: FalhaDaPublicacao | null,
  recusas: readonly { chave: string; recusa: { ordem: number } }[],
): boolean {
  const chave = recusas.find((item) => item.recusa.ordem === 0)?.chave;
  if (problema?.errors?.[0]?.code !== CODIGO_FORMULARIO_OBRIGATORIO || !chave) return false;
  const campo = document.getElementById(`retificacao-parte-${chave}`);
  campo?.focus();
  return !!campo;
}

export function eRecusaLocalDaConferencia(problema: FalhaDaPublicacao | null): boolean {
  return problema !== null && 'origem' in problema && problema.tipo === 'recusas_da_conferencia';
}
