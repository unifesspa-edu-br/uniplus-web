import type { AtoDoProcessoDto, ProdutoPrevistoDto } from '@uniplus/shared-data/selecao';

import { rotuloDoAto } from './apresentacao-do-ato';
import { nomeDoProduto, type PoliticaParaConfirmar } from './previstos-do-edital';

/** Como sai pela primeira vez o resultado que o item decide, conferido antes de abrir. */
export interface ResultadoAPublicar {
  /** O sistema não sabe calcular: a pessoa confirma que o documento foi preparado fora dele. */
  readonly tipo: 'sem-calculo';
  /** Por que não há cálculo, nas palavras da API. */
  readonly motivos: readonly string[];
}

/**
 * O que o formulário publica: um documento novo, a correção de um ato já publicado ou um item que
 * o edital declara — a primeira publicação dele ou a correção da publicação mais recente.
 */
export type ModoDaPublicacao =
  | { readonly tipo: 'avulso' }
  | { readonly tipo: 'correcao'; readonly ato: AtoDoProcessoDto }
  | {
      readonly tipo: 'previsto';
      readonly item: ProdutoPrevistoDto;
      /** A política do certame a confirmar; `null` quando o item não é resultado. */
      readonly politica: PoliticaParaConfirmar | null;
      /** O ato que a publicação corrige; `null` na primeira publicação do item. */
      readonly corrigido: AtoDoProcessoDto | null;
      /** O sistema anexa as listas, e a pessoa envia só o texto do ato. */
      readonly anexosDoSistema?: boolean;
      /** Presente só na primeira publicação de um resultado conferido na tela dele. */
      readonly resultado?: ResultadoAPublicar;
    };

/** O ato que a publicação corrige, quando o modo já o fixa; `null` quando não fixa nenhum. */
export function atoDaCorrecao(modo: ModoDaPublicacao | null): AtoDoProcessoDto | null {
  if (modo?.tipo === 'correcao') return modo.ato;
  return modo?.tipo === 'previsto' ? modo.corrigido : null;
}

/** O que dizer no lugar do envio de anexos; `null` quando é a pessoa quem os envia. */
export function avisoDosAnexosDoSistema(modo: ModoDaPublicacao | null): string | null {
  if (modo?.tipo !== 'previsto' || !modo.anexosDoSistema) return null;
  return modo.corrigido === null
    ? 'O sistema anexa as listas geradas. Envie só o texto do ato.'
    : 'As listas já publicadas se repetem nesta correção. Envie só o texto novo.';
}

/** O item do edital que se publica; `null` fora do modo dos itens previstos. */
export function itemDo(modo: ModoDaPublicacao | null): ProdutoPrevistoDto | null {
  return modo?.tipo === 'previsto' ? modo.item : null;
}

/** O resultado conferido que se publica; `null` nos demais modos. */
export function resultadoDo(modo: ModoDaPublicacao | null): ResultadoAPublicar | null {
  return modo?.tipo === 'previsto' ? (modo.resultado ?? null) : null;
}

/** A política a confirmar antes de enviar; só o item que é resultado a traz. */
export function politicaDo(modo: ModoDaPublicacao | null): PoliticaParaConfirmar | null {
  return modo?.tipo === 'previsto' ? modo.politica : null;
}

/** O tipo do ato é escolhido na tela, salvo no item do edital, que já o traz. */
export function escolheOTipo(modo: ModoDaPublicacao | null): boolean {
  return modo?.tipo !== 'previsto';
}

/** O título do formulário: a correção nomeia o ato corrigido, e o item, o tipo que publica. */
export function tituloDa(modo: ModoDaPublicacao | null): string {
  const corrigido = atoDaCorrecao(modo);
  if (corrigido !== null) return `Corrigir ${rotuloDoAto(corrigido)}`;
  const item = itemDo(modo);
  return item === null ? 'Publicar documento' : `Publicar ${nomeDoProduto(item)}`;
}
