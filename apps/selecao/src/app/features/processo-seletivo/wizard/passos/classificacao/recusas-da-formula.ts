import { distribuirCausas, type CausaDeCampo } from '@uniplus/shared-core/http';

import { recusaDaClassificacaoPeloDesempate } from '../desempate/recusas-do-desempate';
import type { WizardDraft } from '../../processo-seletivo.models';
import {
  ehCampoDaEscala,
  ehCampoDaResolucao,
  ehCampoDasCasas,
  exigeResolucaoPesoAreaEnem,
} from './classificacao-para-comando';
import {
  mensagemDaRecusaDaEscala,
  mensagemDaRecusaDaResolucao,
  mensagemDaRecusaDasCasas,
} from './recusas-da-classificacao';

/** A resposta que não traz causa no campo da resolução não a julgou: a recusa anterior fica. */
export type RecusaDaResolucaoNaResposta =
  | { readonly julgada: false }
  | { readonly julgada: true; readonly recusa: string | null };

/** O que cada recusa guardada para o passo Fórmula e precisão passa a ser com uma resposta. */
export interface RecusasDaFormula {
  readonly daResolucao: RecusaDaResolucaoNaResposta;
  /** `null`: a resposta não traz recusa pelo desempate, e a anterior fica. */
  readonly peloDesempate: string | null;
  readonly daEscala: string | null;
  readonly daCasas: string | null;
}

type CampoDaFormula = 'escala' | 'resolucao' | 'casas';

const CAMPOS_DA_FORMULA: readonly (readonly [(campo: string) => boolean, CampoDaFormula])[] = [
  [ehCampoDaEscala, 'escala'],
  [ehCampoDaResolucao, 'resolucao'],
  [ehCampoDasCasas, 'casas'],
];

/** O que da classificação do rascunho decide se a tela mostra a resolução. */
export type ClassificacaoNaTela = Pick<
  WizardDraft['classificacao'],
  'regraCalculoCodigo' | 'baseadoEmEnem'
>;

/**
 * A causa com o código da recusa pelo desempate que o campo dela leva ao lugar dessa recusa no
 * passo Fórmula e precisão: a escolha do ENEM ou, quando a tela a mostra, a resolução. Em outro
 * campo, a causa fica no campo apontado, como qualquer outra.
 */
export function ficaNaRecusaPeloDesempate(
  erro: CausaDeCampo,
  classificacao: ClassificacaoNaTela,
): boolean {
  const naResolucao = ehCampoDaResolucao(erro.field) && exigeResolucaoPesoAreaEnem(classificacao);
  const doLugar = naResolucao || ehCampoDoEnem(erro.field);
  return doLugar && recusaDaClassificacaoPeloDesempate(erro) !== null;
}

/**
 * As recusas da resposta que o passo Fórmula e precisão guarda. A da escala e a das casas reúnem as
 * causas do campo; a da resolução, as do campo que não sejam pelo desempate, e fica `null` quando
 * todas são. A pelo desempate junta as mensagens distintas das causas que ficam no lugar dela.
 */
export function recusasDaFormula(
  erros: readonly CausaDeCampo[],
  classificacao: ClassificacaoNaTela,
): RecusasDaFormula {
  const noLugar = (erro: CausaDeCampo) => ficaNaRecusaPeloDesempate(erro, classificacao);
  const doDesempate = erros.filter(noLugar);
  const { porCampo } = distribuirCausas(erros, campoDaFormula);
  const daResolucao = (porCampo.get('resolucao') ?? []).filter((erro) => !noLugar(erro));
  return {
    daResolucao: recusaDaResolucaoNaResposta(porCampo.has('resolucao'), daResolucao),
    peloDesempate: juntar(doDesempate.map(recusaDaClassificacaoPeloDesempate)),
    daEscala: juntar((porCampo.get('escala') ?? []).map(mensagemDaRecusaDaEscala)),
    daCasas: juntar((porCampo.get('casas') ?? []).map(mensagemDaRecusaDasCasas)),
  };
}

export function ehCampoDoEnem(campo: string): boolean {
  return (campo.split('.').at(-1) ?? campo).toLowerCase() === 'baseadoemenem';
}

function campoDaFormula(campo: string): CampoDaFormula | null {
  return CAMPOS_DA_FORMULA.find(([eh]) => eh(campo))?.[1] ?? null;
}

/** Os textos distintos numa frase só, ou `null` quando não há nenhum. */
function juntar(textos: readonly (string | null)[]): string | null {
  const distintos = [...new Set(textos.filter((texto) => texto !== null))];
  return distintos.length === 0 ? null : distintos.join(' ');
}

function recusaDaResolucaoNaResposta(
  julgada: boolean,
  causas: readonly CausaDeCampo[],
): RecusaDaResolucaoNaResposta {
  if (!julgada) return { julgada: false };
  return { julgada: true, recusa: juntar(causas.map(mensagemDaRecusaDaResolucao)) };
}
