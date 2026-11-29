import type { RegraEliminacaoConfigurada } from '../../processo-seletivo.models';
import {
  eliminacaoUsaAreaEMinimo,
  eliminacaoUsaEtapa,
  recusaNoPassoDaEliminacao,
} from '../classificacao/classificacao-para-comando';
import { itemDeEliminacaoDoCampo } from '../classificacao/recusas-do-catalogo';
import { mensagemDaApiOu, PREFIXO_DA_RECUSA } from '../classificacao/recusas-da-classificacao';

/**
 * As recusas das regras de eliminação que o resumo explica mesmo quando o campo não aponta a regra.
 * O servidor aponta a regra pelo campo `regrasEliminacao[i]`, e a tela a nomeia pela posição, como
 * na própria validação. O texto é sempre o que o servidor deu.
 */
const CODIGOS_DA_RECUSA_DA_ELIMINACAO: ReadonlySet<string> = new Set([
  `${PREFIXO_DA_RECUSA}corte_em_area_repetido`,
  `${PREFIXO_DA_RECUSA}corte_em_area_fora_do_quadro`,
  `${PREFIXO_DA_RECUSA}falta_em_dia_de_prova_enem_repetida`,
  `${PREFIXO_DA_RECUSA}ausencia_na_etapa_repetida`,
  'uniplus.selecao.processo_seletivo.ausencia_na_etapa_do_enem',
  'uniplus.selecao.regra_eliminacao.area_invalida',
  'uniplus.selecao.processo_seletivo.eliminacao_enem_fora_de_processo_enem',
]);

const TEXTO_GENERICO_DA_RECUSA =
  'O servidor recusou a regra de eliminação. Confira os campos da regra.';

const REGRA = 'Regra de eliminação';

export type CampoDaRegra = 'etapa' | 'area' | 'minimo';

/** Pelo nome em minúsculas, como `itemDeEliminacaoDoCampo` o devolve. */
const CAMPO_DA_REGRA: Readonly<Record<string, CampoDaRegra>> = {
  etaparef: 'etapa',
  areacodigo: 'area',
  minimo: 'minimo',
};

/**
 * O campo de cada recusa que o servidor aponta só pela regra, sem sufixo: a repetição da área e a
 * da etapa são recusadas em `regrasEliminacao[i]`, e é o campo delas que as corrige.
 */
const CAMPO_DA_RECUSA_SEM_SUFIXO: Readonly<Record<string, CampoDaRegra>> = {
  [`${PREFIXO_DA_RECUSA}corte_em_area_repetido`]: 'area',
  [`${PREFIXO_DA_RECUSA}ausencia_na_etapa_repetida`]: 'etapa',
};

/** Se o campo aparece na tela com a regra que a posição tem. */
const CAMPO_NA_TELA: Readonly<Record<CampoDaRegra, (regraCodigo: string) => boolean>> = {
  etapa: eliminacaoUsaEtapa,
  area: eliminacaoUsaAreaEMinimo,
  minimo: eliminacaoUsaAreaEMinimo,
};

type CausaDaRegra = { readonly field: string; readonly code: string; readonly message: string };

/**
 * O campo de uma regra de eliminação que a recusa aponta, por `índice.campo`, qualquer que seja o
 * código; `undefined` quando a regra não existe na posição ou a tela não mostra o campo com ela.
 */
export function campoDaRegraNaRecusa(
  erro: Omit<CausaDaRegra, 'message'>,
  regras: readonly Pick<RegraEliminacaoConfigurada, 'regraCodigo'>[],
): string | undefined {
  const item = itemDeEliminacaoDoCampo(erro.field);
  const regra = item === undefined ? undefined : regras[item.posicao];
  if (item === undefined || regra === undefined) return undefined;
  const campo =
    item.nome === undefined ? CAMPO_DA_RECUSA_SEM_SUFIXO[erro.code] : CAMPO_DA_REGRA[item.nome];
  const naTela = campo !== undefined && CAMPO_NA_TELA[campo](regra.regraCodigo);
  return naTela ? `${item.posicao}.${campo}` : undefined;
}

/** As recusas que o servidor aponta num campo de uma regra, por `índice.campo`, todas as do campo juntas. */
export function recusasDoCorte(
  erros: readonly CausaDaRegra[],
  regras: readonly Pick<RegraEliminacaoConfigurada, 'regraCodigo'>[],
): ReadonlyMap<string, string> {
  const porCampo = new Map<string, string[]>();
  for (const erro of erros) {
    const chave = campoDaRegraNaRecusa(erro, regras);
    if (chave === undefined) continue;
    const mensagem = mensagemDaApiOu(erro, TEXTO_GENERICO_DA_RECUSA);
    porCampo.set(chave, [...(porCampo.get(chave) ?? []), mensagem]);
  }
  return new Map([...porCampo].map(([chave, textos]) => [chave, [...new Set(textos)].join(' ')]));
}

/**
 * As recusas que a falha do servidor (status 500 ou mais) leva aos campos das regras, por
 * `índice.campo`: só as de código de eliminação reconhecido, qualquer que seja a regra na posição;
 * com duas no mesmo campo, fica a última.
 */
export function recusasDoCorteNaFalhaDoServidor(
  erros: readonly CausaDaRegra[],
): ReadonlyMap<string, string> {
  const recusas = new Map<string, string>();
  for (const erro of erros) {
    const item = itemDeEliminacaoDoCampo(erro.field);
    const campo =
      item?.nome === undefined ? CAMPO_DA_RECUSA_SEM_SUFIXO[erro.code] : CAMPO_DA_REGRA[item.nome];
    if (item === undefined || campo === undefined) continue;
    if (!CODIGOS_DA_RECUSA_DA_ELIMINACAO.has(erro.code)) continue;
    recusas.set(`${item.posicao}.${campo}`, mensagemDaApiOu(erro, TEXTO_GENERICO_DA_RECUSA));
  }
  return recusas;
}

/**
 * O texto da recusa de uma regra de eliminação no resumo: a mensagem que a API deu, com a posição
 * da regra quando o campo a aponta. Fora de uma regra e de um código de eliminação, `null`.
 */
export function recusaDaEliminacao(erro: CausaDaRegra): string | null {
  const indice = itemDeEliminacaoDoCampo(erro.field)?.posicao;
  if (indice === undefined && !CODIGOS_DA_RECUSA_DA_ELIMINACAO.has(erro.code)) return null;
  const mensagem = mensagemDaApiOu(erro, TEXTO_GENERICO_DA_RECUSA);
  return indice === undefined ? mensagem : `${REGRA} ${indice + 1}: ${mensagem}`;
}

/**
 * A recusa de uma regra de eliminação vista do passo da fórmula: a mensagem da API com a posição da
 * regra e o nome do passo onde corrigi-la; `null` fora de uma regra.
 */
export function recusaDaEliminacaoNoPasso(erro: CausaDaRegra): string | null {
  const indice = itemDeEliminacaoDoCampo(erro.field)?.posicao;
  if (indice === undefined) return null;
  const mensagem = mensagemDaApiOu(erro, TEXTO_GENERICO_DA_RECUSA);
  return recusaNoPassoDaEliminacao(`${REGRA} ${indice + 1}`, mensagem);
}
