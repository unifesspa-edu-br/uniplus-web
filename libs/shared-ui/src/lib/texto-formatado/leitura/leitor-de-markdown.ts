import MarkdownIt, { type MarkdownIt as LeitorMarkdown } from 'markdown-it';
import { alert } from '@mdit/plugin-alert';
import { MARCADORES_DE_DESTAQUE } from './destaques';

type RegraInline = ReturnType<LeitorMarkdown['inline']['ruler']['getRules']>[number];

function regraDeCodigo(leitor: LeitorMarkdown): RegraInline {
  const regras = leitor.inline.ruler.getRules('');
  leitor.inline.ruler.disable('backticks');
  const restantes = leitor.inline.ruler.getRules('');
  const codigo = regras.find((regra) => !restantes.includes(regra));
  leitor.inline.ruler.enable('backticks');
  if (!codigo) throw new Error('Regra de código em linha não encontrada.');
  return codigo;
}

function registrarQuebrasDeCodigo(leitor: LeitorMarkdown): void {
  const codigo = regraDeCodigo(leitor);
  leitor.inline.ruler.at('backticks', (estado, silencioso) => {
    const inicio = estado.pos;
    const aceito = codigo(estado, silencioso);
    const item = estado.tokens.at(-1);
    if (aceito && !silencioso && item?.type === 'code_inline')
      item.meta = {
        ...item.meta,
        quebrasNaFonte: estado.src.slice(inicio, estado.pos).split('\n').length - 1,
      };
    return aceito;
  });
}

export function criarLeitor(html = false): LeitorMarkdown {
  const leitor = new MarkdownIt('commonmark', {
    html,
    linkify: false,
    typographer: false,
    maxNesting: 512,
  });
  leitor.enable(['table', 'strikethrough']);
  if (html) registrarQuebrasDeCodigo(leitor);
  leitor.use(alert, { alertNames: MARCADORES_DE_DESTAQUE, deep: false });
  leitor.validateLink = () => true;
  return leitor;
}
