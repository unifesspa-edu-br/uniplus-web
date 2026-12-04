import { DESTAQUES } from '../leitura/destaques';
import type { ComandoDeFormatacao } from './aplicar-comando';

export interface BotaoDeFormatacao {
  comando: ComandoDeFormatacao;
  rotulo: string;
  atalho?: string;
}
export const BOTOES_DE_FORMATACAO: BotaoDeFormatacao[] = [
  { comando: 'titulo', rotulo: 'Título' },
  { comando: 'subtitulo', rotulo: 'Subtítulo' },
  { comando: 'negrito', rotulo: 'Negrito', atalho: 'Control+B' },
  { comando: 'italico', rotulo: 'Itálico', atalho: 'Control+I' },
  { comando: 'lista', rotulo: 'Lista' },
  { comando: 'numerada', rotulo: 'Lista numerada' },
  { comando: 'tabela', rotulo: 'Tabela' },
  { comando: 'link', rotulo: 'Link', atalho: 'Control+K' },
];
export const BOTOES_DE_DESTAQUE: BotaoDeFormatacao[] = Object.entries(DESTAQUES).map(
  ([comando, rotulo]) => ({ comando: comando as ComandoDeFormatacao, rotulo }),
);
