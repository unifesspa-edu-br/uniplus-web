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
