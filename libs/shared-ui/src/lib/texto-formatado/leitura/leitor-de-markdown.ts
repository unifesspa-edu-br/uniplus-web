import MarkdownIt, { type MarkdownIt as LeitorMarkdown } from 'markdown-it';
import { alert } from '@mdit/plugin-alert';
import { MARCADORES_DE_DESTAQUE } from './destaques';

export function criarLeitor(html = false): LeitorMarkdown {
  const leitor = new MarkdownIt('commonmark', {
    html,
    linkify: false,
    typographer: false,
    maxNesting: 512,
  });
  leitor.enable(['table', 'strikethrough']);
  leitor.use(alert, { alertNames: MARCADORES_DE_DESTAQUE, deep: false });
  leitor.validateLink = () => true;
  return leitor;
}
