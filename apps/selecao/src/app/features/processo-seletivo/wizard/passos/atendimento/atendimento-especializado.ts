import type { CondicaoAtendimentoDto } from '@uniplus/shared-data/configuracao';

import type {
  AtendimentoCondicaoSelecionada,
  ReferenciaDeAtendimento,
} from '../../processo-seletivo.models';
import type { DeclaracaoDaProvaPresencial } from '../prova-presencial/declaracao-da-prova-presencial';
import { CODIGO_CONDICAO_PCD } from './catalogos-de-atendimento.service';

/** O que muda na oferta: as condições e, quando a condição PcD deixa de valer, os tipos de deficiência. */
export interface AlteracaoDaOferta {
  readonly condicoes: readonly AtendimentoCondicaoSelecionada[];
  readonly tiposDeficiencia?: readonly ReferenciaDeAtendimento[];
}

/**
 * A regra do PcD é bicondicional (ADR-0067): tipos de deficiência só valem com a condição de
 * código oficial `PCD` entre as condições. O código decide, e não o catálogo: o rascunho já
 * guarda o código de cada condição selecionada.
 */
export function ehPcd(codigo: string): boolean {
  return codigo.toUpperCase() === CODIGO_CONDICAO_PCD;
}

function restaPcd(condicoes: readonly AtendimentoCondicaoSelecionada[]): boolean {
  return condicoes.some((item) => ehPcd(item.codigo));
}

/**
 * Desmarcar a condição PcD esvazia os tipos de deficiência: sem ela o servidor recusa qualquer
 * tipo ofertado. Só quando, depois da desmarcação, não resta outra condição PcD (a removida
 * hidratada e a ativa que a substituiu satisfazem o pré-requisito juntas).
 */
export function aposMarcarCondicao(
  atuais: readonly AtendimentoCondicaoSelecionada[],
  condicao: AtendimentoCondicaoSelecionada,
  marcada: boolean,
): AlteracaoDaOferta {
  const condicoes = marcada
    ? [...atuais, condicao]
    : atuais.filter((item) => item.id !== condicao.id);

  return !marcada && ehPcd(condicao.codigo) && !restaPcd(condicoes)
    ? { condicoes, tiposDeficiencia: [] }
    : { condicoes };
}

/**
 * Marca ou desmarca de uma vez só as condições ativas. As removidas preservadas no rascunho não são
 * tocadas, e os tipos de deficiência saem se, depois da alteração, nenhuma condição PcD restar.
 */
export function aposMarcarTodas(
  removidas: readonly AtendimentoCondicaoSelecionada[],
  ativas: readonly AtendimentoCondicaoSelecionada[],
  marcar: boolean,
): AlteracaoDaOferta {
  const condicoes = marcar ? [...removidas, ...ativas] : [...removidas];
  return restaPcd(condicoes) ? { condicoes } : { condicoes, tiposDeficiencia: [] };
}

/**
 * Remover uma condição removida também esvazia os tipos de deficiência quando ela era a PcD e
 * nenhuma outra condição PcD resta: sem isso a validação continuaria recusando o passo sem nenhum
 * controle na tela capaz de desfazer a causa.
 */
export function aposRemover(
  atuais: readonly AtendimentoCondicaoSelecionada[],
  id: string,
): AlteracaoDaOferta {
  const removida = atuais.find((item) => item.id === id);
  const condicoes = atuais.filter((item) => item.id !== id);

  return removida !== undefined && ehPcd(removida.codigo) && !restaPcd(condicoes)
    ? { condicoes, tiposDeficiencia: [] }
    : { condicoes };
}

export function comoCondicaoSelecionada(
  condicao: Pick<CondicaoAtendimentoDto, 'id' | 'codigo' | 'nome'>,
): AtendimentoCondicaoSelecionada {
  return { id: condicao.id, codigo: condicao.codigo, nome: condicao.nome };
}

export interface OfertaDeAtendimento {
  readonly condicoes: readonly { readonly id: string }[];
  readonly recursos: readonly { readonly id: string }[];
  readonly tiposDeficiencia: readonly { readonly id: string }[];
}

/** O que a API recebe ao gravar a oferta: só os identificadores dos cadastros de Configuração. */
export function identificadoresDaOferta(oferta: OfertaDeAtendimento): {
  readonly condicaoIds: string[];
  readonly recursoIds: string[];
  readonly tipoDeficienciaIds: string[];
} {
  return {
    condicaoIds: oferta.condicoes.map((item) => item.id),
    recursoIds: oferta.recursos.map((item) => item.id),
    tipoDeficienciaIds: oferta.tiposDeficiencia.map((item) => item.id),
  };
}

export function campoDaRecusa(campo: string): string | null {
  const nome = campo.toLowerCase();
  return (
    ['condicaoids', 'recursoids', 'tipodeficienciaids'].find(
      (chave) => nome === chave || nome.startsWith(chave + '['),
    ) ?? null
  );
}

/** Espelha a conferência da API: só processo com prova presencial exige item. */
export function pedeAoMenosUmItem(
  oferta: OfertaDeAtendimento,
  prova: DeclaracaoDaProvaPresencial | null,
): boolean {
  return (
    prova?.temProvaPresencial === true &&
    !oferta.condicoes.length &&
    !oferta.recursos.length &&
    !oferta.tiposDeficiencia.length
  );
}

export const LUGARES_DA_RECUSA: Record<string, string> = {
  condicaoids: 'Condições aceitas',
  recursoids: 'Recursos de acessibilidade oferecidos',
  tipodeficienciaids: 'Tipos de deficiência reconhecidos',
};
