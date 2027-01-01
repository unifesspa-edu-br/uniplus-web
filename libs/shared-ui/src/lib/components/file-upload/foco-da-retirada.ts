import type { ArquivoEmEnvio } from './arquivo-em-envio';

const CONTROLES_FOCAVEIS =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export interface FocoDaRetirada {
  afetado: string;
  id: string | undefined;
  recusa: boolean;
  retirado: boolean;
}

export function retiradaDoArquivoComFoco(
  lista: HTMLElement | undefined,
  itens: readonly ArquivoEmEnvio[],
): { id: string; indice: number } | null {
  const linha = document.activeElement?.closest('[data-arquivo]');
  const id = linha?.getAttribute('data-arquivo');
  if (!lista || !linha || !id || !lista.contains(linha)) return null;
  if (itens.some((a) => a.id === id)) return null;
  const indice = Array.from(lista.querySelectorAll('[data-arquivo]')).indexOf(linha);
  return { id, indice };
}

export function focoDaRetiradaConcluida(
  pendente: { id: string; indice: number } | null,
  itens: readonly ArquivoEmEnvio[],
  lista?: { nativeElement: HTMLElement },
): FocoDaRetirada | undefined {
  const alvo = pendente ?? retiradaDoArquivoComFoco(lista?.nativeElement, itens);
  if (!alvo) return undefined;
  const atual = itens.find((arquivo) => arquivo.id === alvo.id);
  if (!retiradaConcluida(atual)) return undefined;
  return montarFocoDaRetirada(alvo, atual, itens);
}

function montarFocoDaRetirada(
  alvo: { id: string; indice: number },
  atual: ArquivoEmEnvio | undefined,
  itens: readonly ArquivoEmEnvio[],
): FocoDaRetirada {
  return {
    afetado: alvo.id,
    id: atual ? alvo.id : (itens[alvo.indice]?.id ?? itens.at(-1)?.id),
    recusa: atual?.recusa !== undefined,
    retirado: !atual,
  };
}

export function restaurarFocoDaRetirada(
  retirada: FocoDaRetirada,
  lista: HTMLElement | undefined,
  zona: HTMLElement | undefined,
  focoRestaurado: Element | null,
): 'ignorado' | 'lista' | 'zona' {
  const zonaRestaurada = focoRestaurado === document.activeElement ? zona : undefined;
  const foco = retirada.retirado ? focoRestaurado : retirada.recusa ? zonaRestaurada : undefined;
  if (!focoPermiteRecusa(retirada.afetado, foco)) return 'ignorado';
  if (retirada.retirado && !retirada.id) return 'zona';
  return restaurarFocoDaLista(lista, retirada.id, retirada.recusa) ? 'lista' : 'zona';
}

export function focoPermiteRecusa(afetado: string, zona: Element | null | undefined): boolean {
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
