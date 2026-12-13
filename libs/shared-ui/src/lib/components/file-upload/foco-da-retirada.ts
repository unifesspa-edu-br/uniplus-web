const CONTROLES_FOCAVEIS =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** Restaura o foco apenas se a pessoa ainda não escolheu outro controle. */
export function restaurarFocoDaLista(
  lista: HTMLElement | undefined,
  afetado: string,
  id: string | undefined,
  recusa: boolean,
): boolean {
  if (!focoPodeSerRestaurado(afetado)) return true;
  if (!lista) return false;
  (destinoNaLista(lista, id, recusa) ?? lista).focus();
  return true;
}

function focoPodeSerRestaurado(afetado: string): boolean {
  const foco = document.activeElement;
  return (
    foco === document.body ||
    foco?.getAttribute('data-remover') === afetado ||
    foco?.getAttribute('data-recusa') === afetado
  );
}

function destinoNaLista(
  lista: HTMLElement,
  id: string | undefined,
  recusa: boolean,
): HTMLElement | null | undefined {
  const arquivos = lista.querySelectorAll<HTMLElement>('[data-arquivo]');
  const arquivo = Array.from(arquivos).find((item) => item.getAttribute('data-arquivo') === id);
  const destino = arquivo?.querySelector<HTMLElement>(recusa ? '[data-recusa]' : '[data-remover]');
  if (destino || recusa) return destino;
  return arquivo?.querySelector<HTMLElement>(CONTROLES_FOCAVEIS);
}
