import type { ControleDaCondicao } from './campo-da-homologacao';

/** O nome que a tela dá a cada controle da homologação: os modelos da tela e o resumo da recusa leem esta tabela. */
export const NOME_DO_CONTROLE_DA_HOMOLOGACAO: Readonly<
  Record<ControleDaCondicao | 'resultado', string>
> = {
  resultado: 'Resultado que publica a lista de inscrições homologadas',
  tipo: 'Tipo da condição',
  edicaoDoExame: 'Edição do exame',
  motivoDesfavoravelCodigo: 'Motivo desfavorável',
  enquadramento: 'Para quem a condição vale (opcional)',
};

/** «Alternativa N», com a posição contada de 1. */
export function nomeDaAlternativa(posicao: number): string {
  return `Alternativa ${posicao + 1}`;
}

/** «Condição N», com a posição contada de 1. */
export function nomeDaCondicao(posicao: number): string {
  return `Condição ${posicao + 1}`;
}
