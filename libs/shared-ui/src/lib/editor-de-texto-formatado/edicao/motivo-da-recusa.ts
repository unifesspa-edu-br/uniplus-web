import type { EstadoDeEdicao } from './aplicar-comando';

export type MotivoDaRecusa =
  | 'sem-conteudo'
  | 'corta-formatacao'
  | 'caractere-vizinho'
  | 'mudaria-o-texto'
  | 'trecho-reservado'
  | 'mudaria-as-palavras'
  | 'enter-com-selecao'
  | 'rotulo-do-link'
  | 'link-em-varias-linhas'
  | 'selecao-perdida';

export interface Recusa {
  readonly recusa: MotivoDaRecusa;
}

export function recusar(motivo: MotivoDaRecusa): Recusa {
  return { recusa: motivo };
}

export function ehRecusa(resultado: EstadoDeEdicao | Recusa): resultado is Recusa {
  return 'recusa' in resultado;
}
