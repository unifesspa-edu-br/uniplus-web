import type { ComandoDeFormatacao } from './aplicar-comando';

export type AcaoDoEditor = ComandoDeFormatacao | 'desfazer' | 'refazer';

export function acaoDoAtalho(evento: KeyboardEvent): AcaoDoEditor | undefined {
  if (evento.isComposing || !(evento.ctrlKey || evento.metaKey) || evento.altKey) return undefined;
  const tecla = evento.key.toLowerCase();
  if (tecla === 'z') return evento.shiftKey ? 'refazer' : 'desfazer';
  if (evento.shiftKey) return undefined;
  const acoes: Record<string, AcaoDoEditor> = {
    y: 'refazer',
    b: 'negrito',
    i: 'italico',
    k: 'link',
  };
  return acoes[tecla];
}
