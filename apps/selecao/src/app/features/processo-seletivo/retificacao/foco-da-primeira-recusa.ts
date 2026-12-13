export function focarPrimeiraRecusa(raiz: HTMLElement): boolean {
  const elementos = [...raiz.querySelectorAll<HTMLElement>('[data-ordem-da-recusa]')];
  const primeiro = elementos.sort(
    (primeira, segunda) =>
      Number(primeira.dataset['ordemDaRecusa']) - Number(segunda.dataset['ordemDaRecusa']),
  )[0];
  if (!primeiro) return false;
  primeiro.focus();
  primeiro.scrollIntoView?.({ block: 'nearest' });
  return true;
}
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { CODIGO_FORMULARIO_OBRIGATORIO } from './recusas-de-formulario-obrigatorio';

export function focarRecusaDeFormulario(
  problema: ProblemDetails | null,
  chave: string | undefined,
): boolean {
  if (problema?.errors?.[0]?.code !== CODIGO_FORMULARIO_OBRIGATORIO || !chave) return false;
  const campo = document.getElementById(`retificacao-parte-${chave}`);
  campo?.focus();
  return !!campo;
}
