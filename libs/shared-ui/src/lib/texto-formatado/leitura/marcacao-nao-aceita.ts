import type { Token } from 'markdown-it';
import { enderecoPermitido } from './endereco-permitido';
import { MARCADORES_DE_DESTAQUE } from './destaques';
import { MENSAGENS_DE_RECUSA as M } from './mensagens-de-recusa';

export interface AvisoDeMarcacao {
  linha: number;
  mensagem: string;
}

const MENSAGENS: Record<string, string> = {
  image: M.imagem,
  fence: M.codigo,
  code_block: M.codigo,
  code_inline: M.codigo,
  s_open: M.riscado,
  html_block: M.html,
  html_inline: M.html,
};

function avisoDoTrecho(item: Token, linha: number): AvisoDeMarcacao[] {
  const mensagem = MENSAGENS[item.type];
  if (mensagem) return [{ linha, mensagem }];
  if (item.type === 'link_open' && !enderecoPermitido(String(item.attrGet('href') ?? '')))
    return [{ linha, mensagem: M.link }];
  return [];
}

function avisosDosTrechos(itens: Token[], linhaInicial: number): AvisoDeMarcacao[] {
  const avisos: AvisoDeMarcacao[] = [];
  let linha = linhaInicial;
  for (const item of itens) {
    avisos.push(...avisoDoTrecho(item, linha));
    if (item.children)
      avisos.push(
        ...avisosDosTrechos(item.children, item.map?.[0] != null ? item.map[0] + 1 : linha),
      );
    if (item.type === 'softbreak' || item.type === 'hardbreak') linha++;
    if (item.type === 'code_inline') linha += Number(item.meta?.['quebrasNaFonte'] ?? 0);
  }
  return avisos;
}

function conteudoDaCitacao(itens: Token[], indice: number): string {
  const proximo = itens
    .slice(indice + 1)
    .find(
      (item) =>
        item.type === 'inline' ||
        item.type === 'blockquote_open' ||
        item.type === 'blockquote_close',
    );
  return proximo?.type === 'inline' ? proximo.content : '';
}

function avisoDaCitacao(itens: Token[], indice: number): AvisoDeMarcacao[] {
  const conteudo = conteudoDaCitacao(itens, indice);
  const marcador = /^\[!([^\]]+)\]/.exec(conteudo)?.[1];
  const linha = (itens[indice].map?.[0] ?? 0) + 1;
  if (marcador && MARCADORES_DE_DESTAQUE.some((nome) => nome === marcador.toLowerCase()))
    return [{ linha, mensagem: M.destaqueAninhado }];
  if (marcador || conteudo.startsWith('[!')) return [{ linha, mensagem: M.destaque }];
  return [{ linha, mensagem: M.citacao }];
}

function avisoEstrutural(item: Token, linha: number, nivel: number): AvisoDeMarcacao[] {
  if (item.type === 'hr') return [{ linha, mensagem: M.separacao }];
  if (item.type === 'heading_open' && Number(item.tag.slice(1)) > 4)
    return [{ linha, mensagem: M.titulo }];
  if ((item.type === 'bullet_list_open' || item.type === 'ordered_list_open') && nivel === 5)
    return [{ linha, mensagem: M.lista }];
  return [];
}

function variacaoDaLista(tipo: string): number {
  if (tipo === 'bullet_list_open' || tipo === 'ordered_list_open') return 1;
  if (tipo === 'bullet_list_close' || tipo === 'ordered_list_close') return -1;
  return 0;
}

export function marcacaoNaoAceita(itens: Token[]): AvisoDeMarcacao[] {
  const avisos: AvisoDeMarcacao[] = [];
  let linha = 1;
  let nivel = 0;
  for (const [indice, item] of itens.entries()) {
    if (item.map) linha = item.map[0] + 1;
    nivel += variacaoDaLista(item.type);
    if (item.type === 'blockquote_open') avisos.push(...avisoDaCitacao(itens, indice));
    avisos.push(...avisoEstrutural(item, linha, nivel), ...avisosDosTrechos([item], linha));
  }
  return avisos;
}
