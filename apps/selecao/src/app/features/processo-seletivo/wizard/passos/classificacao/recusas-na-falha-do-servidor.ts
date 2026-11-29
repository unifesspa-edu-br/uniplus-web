import type { CausaDeCampo } from '@uniplus/shared-core/http';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';
import { recusaDaClassificacaoPeloDesempate } from '../desempate/recusas-do-desempate';
import { recusaDaEliminacao } from '../eliminacao/recusas-da-eliminacao';
import {
  ehCampoDaEscala,
  ehCampoDaResolucao,
  ehCampoDasCasas,
  recusaNoPassoDaFormula,
} from './classificacao-para-comando';
import {
  mensagemDaRecusaDaEscala,
  mensagemDaRecusaDaResolucao,
  mensagemDaRecusaDasCasas,
} from './recusas-da-classificacao';
import { recusaDaRegraDaFormula } from './recusas-do-catalogo';
import type { RecusaDaResolucaoNaResposta, RecusasDaFormula } from './recusas-da-formula';

type Explicar = (erro: CausaDeCampo) => string | null;

/**
 * O texto do resumo de cada causa na falha do servidor (status 500 ou mais), em que nenhuma causa
 * fica junto do campo: a regra de eliminação, a regra do catálogo e os campos da fórmula com o
 * passo onde corrigi-los, sem distinguir o passo que gravou; `null` quando a tela não a explica.
 * A escala usa a mensagem da primeira causa dela que não é recusa pelo desempate.
 */
export function textoNaFalhaDoServidor(causas: readonly CausaDeCampo[]): Explicar {
  const daEscala = causas.find(
    (erro) => ehCampoDaEscala(erro.field) && recusaDaClassificacaoPeloDesempate(erro) === null,
  );
  const escala =
    daEscala === undefined
      ? null
      : recusaNoPassoDaFormula('Escala da nota final', mensagemDaRecusaDaEscala(daEscala));
  return (erro) =>
    recusaDaClassificacaoPeloDesempate(erro) ??
    recusaDaEliminacao(erro) ??
    recusaDaRegraDaFormula(erro) ??
    (ehCampoDaEscala(erro.field) ? escala : null) ??
    textoDoCampoDaFormula(erro);
}

function textoDoCampoDaFormula(erro: CausaDeCampo): string | null {
  if (ehCampoDasCasas(erro.field))
    return recusaNoPassoDaFormula('Casas de arredondamento', mensagemDaRecusaDasCasas(erro));
  return ehCampoDaResolucao(erro.field)
    ? `Resolução de Peso por Área, no passo ${NOME_DO_PASSO_DA_FORMULA}: ${mensagemDaRecusaDaResolucao(erro)}`
    : null;
}

const naoEhPeloDesempate = (erro: CausaDeCampo) =>
  recusaDaClassificacaoPeloDesempate(erro) === null;

/**
 * As recusas que a falha do servidor (status 500 ou mais) leva ao passo Fórmula e precisão. A
 * causa pelo desempate, em qualquer campo, só vai à recusa pelo desempate; a escala e a resolução
 * ficam com a primeira causa delas que não seja pelo desempate, e as casas não são marcadas.
 */
export function recusasDaFormulaNaFalhaDoServidor(
  erros: readonly CausaDeCampo[],
): RecusasDaFormula {
  const peloDesempate = [...new Set(erros.map(recusaDaClassificacaoPeloDesempate))].filter(
    (recusa) => recusa !== null,
  );
  const daEscala = erros.find((erro) => ehCampoDaEscala(erro.field) && naoEhPeloDesempate(erro));
  return {
    daResolucao: resolucaoNaFalha(erros.filter((erro) => ehCampoDaResolucao(erro.field))),
    peloDesempate: peloDesempate.length === 0 ? null : peloDesempate.join(' '),
    daEscala: daEscala === undefined ? null : mensagemDaRecusaDaEscala(daEscala),
    daCasas: null,
  };
}

function resolucaoNaFalha(sobOCampo: readonly CausaDeCampo[]): RecusaDaResolucaoNaResposta {
  if (sobOCampo.length === 0) return { julgada: false };
  const causa = sobOCampo.find(naoEhPeloDesempate);
  return { julgada: true, recusa: causa === undefined ? null : mensagemDaRecusaDaResolucao(causa) };
}
