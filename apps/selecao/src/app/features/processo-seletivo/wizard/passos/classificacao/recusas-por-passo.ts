import { type CausaDeCampo, type ProblemDetails } from '@uniplus/shared-core/http';

import { recusaDaClassificacaoPeloDesempate } from '../desempate/recusas-do-desempate';
import {
  campoDaRegraNaRecusa,
  recusaDaEliminacao,
  recusaDaEliminacaoNoPasso,
} from '../eliminacao/recusas-da-eliminacao';
import type { WizardDraft } from '../../processo-seletivo.models';
import {
  classificacaoUsaFormulaLocal,
  ehCampoDaEscala,
  ehCampoDaResolucao,
  ehCampoDasCasas,
  exigeResolucaoPesoAreaEnem,
  recusaNoPassoDaFormula,
} from './classificacao-para-comando';
import {
  mensagemDaRecusaDaEscala,
  mensagemDaRecusaDaResolucao,
  mensagemDaRecusaDasCasas,
} from './recusas-da-classificacao';
import {
  controleDoCatalogo,
  recusaDaRegraDaFormula,
  type ControleDoCatalogo,
} from './recusas-do-catalogo';
import { ficaNaRecusaPeloDesempate } from './recusas-da-formula';

/** O passo que grava a classificação inteira e cujo resumo mostra a recusa. */
export type PassoDaClassificacao = 'formula' | 'eliminacao';

type Classificacao = WizardDraft['classificacao'];

const usaFormulaLocal = (classificacao: Classificacao) =>
  classificacaoUsaFormulaLocal(classificacao.regraCalculoCodigo);

/** Um campo do passo da fórmula que a recusa pode apontar. */
interface CampoDaFormula {
  readonly ehOCampo: (campo: string) => boolean;
  readonly rotulo: string;
  readonly texto: (erro: CausaDeCampo) => string;
  /** Se a tela mostra o campo com a classificação do rascunho. */
  readonly apareceNaTela: (classificacao: Classificacao) => boolean;
}

const CAMPOS_DA_FORMULA: readonly CampoDaFormula[] = [
  {
    ehOCampo: ehCampoDaEscala,
    rotulo: 'Escala da nota final',
    texto: mensagemDaRecusaDaEscala,
    apareceNaTela: usaFormulaLocal,
  },
  {
    ehOCampo: ehCampoDaResolucao,
    rotulo: 'Resolução de Peso por Área',
    texto: mensagemDaRecusaDaResolucao,
    apareceNaTela: exigeResolucaoPesoAreaEnem,
  },
  {
    ehOCampo: ehCampoDasCasas,
    rotulo: 'Casas de arredondamento',
    texto: mensagemDaRecusaDasCasas,
    apareceNaTela: usaFormulaLocal,
  },
];

const campoDaFormula = (erro: CausaDeCampo) =>
  CAMPOS_DA_FORMULA.find(({ ehOCampo }) => ehOCampo(erro.field));

const POSICAO_DA_REGRA = /^regraEliminacao\.(\d+)$/;

/**
 * A recusa com causas julgou as regras do catálogo, qualquer que seja o status abaixo de 500 (422
 * de validação ou 409 de conflito). As causas de uma falha do servidor (5xx) não vão aos campos.
 */
export function julgaOCatalogo(problema: ProblemDetails): boolean {
  return problema.status < 500 && Boolean(problema.errors?.length);
}

/**
 * O passo que mostra a causa junto do campo que ela aponta, com a classificação do rascunho;
 * `null` quando nenhum a mostra.
 */
function passoDoCampo(
  erro: CausaDeCampo,
  problema: ProblemDetails,
  classificacao: Classificacao,
): PassoDaClassificacao | null {
  // Sem causa nenhuma, a raiz só é explicada no resumo: não há recusa guardada em campo.
  if (!problema.errors?.length) return null;
  if (campoDaRegraNaRecusa(erro, classificacao.regrasEliminacao) !== undefined) return 'eliminacao';
  const controle = julgaOCatalogo(problema) ? controleDoCatalogo(erro.field) : undefined;
  if (controle !== undefined) return passoDoControle(controle, classificacao);
  if (ficaNaRecusaPeloDesempate(erro, classificacao)) return 'formula';
  return campoDaFormula(erro)?.apareceNaTela(classificacao) ? 'formula' : null;
}

/** O passo do controle do catálogo, quando a tela o mostra com a classificação do rascunho. */
function passoDoControle(
  controle: ControleDoCatalogo,
  classificacao: Classificacao,
): PassoDaClassificacao | null {
  const posicao = POSICAO_DA_REGRA.exec(controle)?.[1];
  if (posicao !== undefined)
    return classificacao.regrasEliminacao[Number(posicao)] === undefined ? null : 'eliminacao';
  return controle !== 'regraArredondamento' || usaFormulaLocal(classificacao) ? 'formula' : null;
}

/** A causa fica junto do campo dela, sem entrar no resumo, só no passo que gravou. */
export function ficaNoCampoDoPasso(
  erro: CausaDeCampo,
  problema: ProblemDetails,
  passo: PassoDaClassificacao,
  classificacao: Classificacao,
): boolean {
  return passoDoCampo(erro, problema, classificacao) === passo;
}

/**
 * O texto da causa no resumo do passo que gravou: a que fica num campo do outro passo vem com o
 * nome do campo e do passo onde corrigi-la; as demais, com o texto da tela que as explica, ou
 * `null`, que pede a mensagem da API.
 */
export function textoNoResumo(
  erro: CausaDeCampo,
  problema: ProblemDetails,
  passo: PassoDaClassificacao,
  classificacao: Classificacao,
): string | null {
  const doCampo = passoDoCampo(erro, problema, classificacao);
  if (doCampo === null || doCampo === passo) return textoDaRecusa(erro);
  return doCampo === 'formula'
    ? textoNoPassoDaFormula(erro, classificacao)
    : recusaDaEliminacaoNoPasso(erro);
}

/** Com a resolução exigida, a recusa pelo desempate aparece sob ela; sem, sob a escolha do ENEM. */
function rotuloDoDesempate(classificacao: Classificacao): string {
  return exigeResolucaoPesoAreaEnem(classificacao)
    ? 'Resolução de Peso por Área'
    : 'Classificação baseada em provas e notas do ENEM';
}

function textoNoPassoDaFormula(erro: CausaDeCampo, classificacao: Classificacao): string | null {
  const peloDesempate = ficaNaRecusaPeloDesempate(erro, classificacao)
    ? recusaDaClassificacaoPeloDesempate(erro)
    : null;
  if (peloDesempate !== null)
    return recusaNoPassoDaFormula(rotuloDoDesempate(classificacao), peloDesempate);
  const campo = campoDaFormula(erro);
  return campo === undefined
    ? recusaDaRegraDaFormula(erro)
    : recusaNoPassoDaFormula(campo.rotulo, campo.texto(erro));
}

/**
 * O texto da tela para a causa que ela explica, ou `null`, que pede a mensagem da API. A causa de
 * um campo da fórmula que não está na tela leva o rótulo do campo.
 */
function textoDaRecusa(erro: CausaDeCampo): string | null {
  const campo = campoDaFormula(erro);
  if (campo !== undefined) return `${campo.rotulo}: ${campo.texto(erro)}`;
  return (
    recusaDaClassificacaoPeloDesempate(erro) ??
    recusaDaEliminacao(erro) ??
    recusaDaRegraDaFormula(erro)
  );
}
