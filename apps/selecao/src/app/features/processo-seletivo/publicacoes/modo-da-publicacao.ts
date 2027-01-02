import type {
  AtoDoProcessoDto,
  ChamadaDoResultado,
  ConferenciaDoResultadoPreliminar,
  DocumentoDoResultadoDto,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';

import { rotuloDoAto } from './apresentacao-do-ato';
import { nomeDoProduto, type PoliticaParaConfirmar } from './previstos-do-edital';

/**
 * O que o formulário publica: um documento novo, a correção de um ato já publicado, um item que
 * o edital declara (a primeira publicação dele ou a correção da publicação mais recente) ou o
 * resultado preliminar de uma chamada.
 */
export type ModoDaPublicacao =
  | { readonly tipo: 'avulso' }
  | { readonly tipo: 'correcao'; readonly ato: AtoDoProcessoDto }
  | {
      readonly tipo: 'previsto';
      readonly item: ProdutoPrevistoDto;
      /** A fase do item, ou a que contém a etapa dele: é por ela que os arquivos são enviados. */
      readonly faseId: string;
      /** A política do certame a confirmar; `null` quando o item não é resultado. */
      readonly politica: PoliticaParaConfirmar | null;
      /** O ato que a publicação corrige; `null` na primeira publicação do item. */
      readonly corrigido: AtoDoProcessoDto | null;
    }
  | {
      readonly tipo: 'chamada';
      readonly chamada: ChamadaDoResultado;
      readonly conferencia: ConferenciaDoResultadoPreliminar;
      /** A lista fechada, com os PDFs assinados que o ato leva. */
      readonly lista: DocumentoDoResultadoDto;
      readonly politica: PoliticaParaConfirmar;
    };

export type ModoDaChamada = Extract<ModoDaPublicacao, { tipo: 'chamada' }>;

/** O ato que a publicação corrige, quando o modo já o fixa; `null` quando não fixa nenhum. */
export function atoDaCorrecao(modo: ModoDaPublicacao | null): AtoDoProcessoDto | null {
  if (modo?.tipo === 'correcao') return modo.ato;
  return modo?.tipo === 'previsto' ? modo.corrigido : null;
}

/** A fase do ato; `null` no ato sem fase, cujos arquivos vão pela rota do processo. */
export function faseDo(modo: ModoDaPublicacao | null): string | null {
  if (modo?.tipo === 'chamada') return modo.chamada.faseId;
  return modo?.tipo === 'previsto' ? modo.faseId : null;
}

export function chamadaDo(modo: ModoDaPublicacao | null): ModoDaChamada | null {
  return modo?.tipo === 'chamada' ? modo : null;
}

/** O item do edital que se publica; `null` fora do modo dos itens previstos. */
export function itemDo(modo: ModoDaPublicacao | null): ProdutoPrevistoDto | null {
  return modo?.tipo === 'previsto' ? modo.item : null;
}

/** A política a confirmar antes de enviar; só a publicação de resultado a traz. */
export function politicaDo(modo: ModoDaPublicacao | null): PoliticaParaConfirmar | null {
  return modo?.tipo === 'previsto' || modo?.tipo === 'chamada' ? modo.politica : null;
}

/** O tipo do ato é escolhido na tela, salvo no item do edital e na chamada, que já o trazem. */
export function escolheOTipo(modo: ModoDaPublicacao | null): boolean {
  return modo?.tipo !== 'previsto' && modo?.tipo !== 'chamada';
}

/** O título do formulário: a correção nomeia o ato corrigido, e o item, o tipo que publica. */
export function tituloDa(modo: ModoDaPublicacao | null): string {
  const corrigido = atoDaCorrecao(modo);
  if (corrigido !== null) return `Corrigir ${rotuloDoAto(corrigido)}`;
  if (modo?.tipo === 'chamada') return `Publicar ${modo.conferencia.produto.nome}`;
  const item = itemDo(modo);
  return item === null ? 'Publicar documento' : `Publicar ${nomeDoProduto(item)}`;
}
