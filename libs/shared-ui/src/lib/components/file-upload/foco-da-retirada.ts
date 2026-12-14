import type { ArquivoEmEnvio } from './arquivo-em-envio';

const CONTROLES_FOCAVEIS =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function focoPermiteRecusa(afetado: string, zona: HTMLElement | undefined): boolean {
  const foco = document.activeElement;
  return (
    foco === document.body ||
    foco === zona ||
    foco?.closest('[data-arquivo]')?.getAttribute('data-arquivo') === afetado
  );
}

/** Escolhe um controle da lista ou o primeiro controle seguinte. */
export function restaurarFocoDaLista(
  lista: HTMLElement | undefined,
  id: string | undefined,
  recusa: boolean,
): boolean {
  if (!lista) return false;
  const destino = destinoNaLista(lista, id, recusa) ?? controleSeguinte(lista);
  if (!destino) return false;
  destino.focus();
  return true;
}

function controleSeguinte(lista: HTMLElement): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>(CONTROLES_FOCAVEIS)).find(
    (controle) =>
      !lista.contains(controle) &&
      !!(lista.compareDocumentPosition(controle) & Node.DOCUMENT_POSITION_FOLLOWING),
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
  return (
    arquivo?.querySelector<HTMLElement>(CONTROLES_FOCAVEIS) ?? controleDoProximo(arquivos, arquivo)
  );
}

function controleDoProximo(
  arquivos: NodeListOf<HTMLElement>,
  atual: HTMLElement | undefined,
): HTMLElement | undefined | null {
  const itens = Array.from(arquivos);
  return itens
    .slice(itens.indexOf(atual as HTMLElement) + 1)
    .map((item) => item.querySelector<HTMLElement>(CONTROLES_FOCAVEIS))
    .find(Boolean);
}

export function retiradaConcluida(arquivo: ArquivoEmEnvio | undefined): boolean {
  return !arquivo || arquivo.recusa !== undefined || arquivo.fase === 'confirmadoComAviso';
}
