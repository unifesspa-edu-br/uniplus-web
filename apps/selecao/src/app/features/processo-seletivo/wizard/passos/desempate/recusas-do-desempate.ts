import type { CausaDeCampo } from '@uniplus/shared-core/http';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';
import type { CriterioDesempateConfigurado } from '../../processo-seletivo.models';
import { mensagemDaRecusaPeloDesempate } from '../classificacao/recusas-da-classificacao';

const CRITERIO_GRAVADO_SEM_QUADRO = `compara a nota de área do ENEM, que só existe com a classificação baseada no ENEM pela média ponderada. Troque a regra do critério ou remova-o no passo Desempate e grave o passo, ou marque o ENEM e a média ponderada no passo ${NOME_DO_PASSO_DA_FORMULA}.`;

/**
 * A recusa por um critério de desempate gravado que compara a nota de área do ENEM, com a
 * classificação fora do ENEM pela média ponderada — pela posição do critério.
 */
export function recusaPorCriterioGravadoSemQuadro(posicao: number): string {
  return `Critério de desempate ${posicao} gravado: ${CRITERIO_GRAVADO_SEM_QUADRO}`;
}

/**
 * O que a tela diz de uma área recusada num critério, depois de "Critério de desempate N: ". Sem o
 * rótulo — a recusa do servidor que não aponta a área —, a frase fala de uma das áreas.
 */
export const RECUSA_DA_AREA = {
  foraDoQuadro: (rotulo: string | null) =>
    `${aArea(rotulo)} não é comum a todos os grupos da resolução de Peso por Área`,
  repetida: (rotulo: string | null) =>
    `${aArea(rotulo)} aparece mais de uma vez na ordem de desempate`,
  citadaPorOutro: (rotulo: string | null, outro: number | null) =>
    outro === null
      ? `${aArea(rotulo)} já é citada por outro critério de desempate`
      : `${aArea(rotulo)} já é citada pelo critério ${outro}`,
  invalida: (rotulo: string | null) => `${aArea(rotulo)} não é uma área do ENEM`,
  obrigatorias: () => 'acrescente ao menos uma área do ENEM',
  emExcesso: () => 'o critério cita mais áreas do que o desempate admite',
} as const;

function aArea(rotulo: string | null): string {
  return rotulo === null ? 'uma das áreas' : `a área ${rotulo}`;
}

const PREFIXO_DA_RECUSA = 'uniplus.selecao.processo_seletivo.';
const FORA_DO_QUADRO = `${PREFIXO_DA_RECUSA}desempate_area_enem_fora_do_quadro`;
const SEM_QUADRO = `${PREFIXO_DA_RECUSA}desempate_area_enem_sem_quadro`;
const CITADA_POR_OUTRO_CRITERIO = `${PREFIXO_DA_RECUSA}area_enem_citada_por_outro_criterio`;
const PREFIXO_DA_RECUSA_DO_CRITERIO = 'uniplus.selecao.criterio_desempate.';

/**
 * A mensagem do servidor para a recusa a uma classificação que deixaria sem nota de área um
 * critério de desempate já gravado, reconhecida pelo `code`; `null` para qualquer outra recusa.
 * A raiz sem causa de campo (`field` vazio) traz só o título do problema, que não é mensagem da
 * causa: a recusa cai no texto genérico.
 */
export function recusaDaClassificacaoPeloDesempate(
  erro: Pick<CausaDeCampo, 'field' | 'code' | 'message'>,
): string | null {
  if (erro.code !== FORA_DO_QUADRO && erro.code !== SEM_QUADRO) return null;
  return mensagemDaRecusaPeloDesempate(erro.field ? erro : { message: '' });
}

/** A frase da recusa, com o rótulo da área e a posição do outro critério que a cita, quando se sabem. */
type TextoDaRecusa = (rotulo: string | null, outro: number | null) => string;

/**
 * As recusas do servidor à gravação do desempate que a tela explica, pelo `code`, com o rótulo da
 * área quando o campo da recusa aponta uma. São as mesmas frases da validação da tela.
 */
const RECUSA_AO_GRAVAR_O_DESEMPATE: ReadonlyMap<string, TextoDaRecusa> = new Map([
  [FORA_DO_QUADRO, RECUSA_DA_AREA.foraDoQuadro],
  [CITADA_POR_OUTRO_CRITERIO, RECUSA_DA_AREA.citadaPorOutro],
  [`${PREFIXO_DA_RECUSA_DO_CRITERIO}area_repetida`, RECUSA_DA_AREA.repetida],
  [`${PREFIXO_DA_RECUSA_DO_CRITERIO}area_invalida`, RECUSA_DA_AREA.invalida],
  [`${PREFIXO_DA_RECUSA_DO_CRITERIO}areas_obrigatorias`, RECUSA_DA_AREA.obrigatorias],
  [`${PREFIXO_DA_RECUSA_DO_CRITERIO}areas_em_excesso`, RECUSA_DA_AREA.emExcesso],
  [
    SEM_QUADRO,
    () =>
      `a classificação gravada não tem o quadro de Peso por Área; escolha a resolução no passo ${NOME_DO_PASSO_DA_FORMULA}, se ainda não escolheu, e grave a classificação`,
  ],
]);

/** A posição do primeiro critério, fora o de `indice`, que cita a área; `null` se nenhum. */
export function outroCriterioQueCita(
  criterios: readonly CriterioDesempateConfigurado[],
  codigo: string,
  indice: number,
): number | null {
  const outro = criterios.findIndex(
    (criterio, posicao) => posicao !== indice && criterio.areas.includes(codigo),
  );
  return outro < 0 ? null : outro + 1;
}

/** O campo da recusa: `criterios[i]`, e `.areas[j]` quando aponta uma área. */
const CAMPO_DO_CRITERIO = /criterios\[(\d+)\](?:\.areas\[(\d+)\])?/;

/** O critério que o campo da recusa aponta e, se aponta uma, a área dele. */
interface AlvoDaRecusa {
  readonly indice: number;
  readonly area: string | undefined;
}

function alvoDaRecusa(
  campo: string,
  criterios: readonly CriterioDesempateConfigurado[],
): AlvoDaRecusa | null {
  const partes = CAMPO_DO_CRITERIO.exec(campo);
  if (partes === null) return null;
  const indice = Number(partes[1]);
  const area = partes[2] === undefined ? undefined : criterios[indice]?.areas[Number(partes[2])];
  return { indice, area };
}

function textoDaRecusa(
  texto: TextoDaRecusa,
  alvo: AlvoDaRecusa | null,
  criterios: readonly CriterioDesempateConfigurado[],
  rotuloDaArea: (codigo: string) => string,
): string {
  if (alvo?.area === undefined) return texto(null, null);
  return texto(rotuloDaArea(alvo.area), outroCriterioQueCita(criterios, alvo.area, alvo.indice));
}

function comoFrase(texto: string): string {
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`;
}

/** O campo do dado que o critério compara: `classificacao.criterios[i].parametros.fato`. */
const DADO_DO_CRITERIO = /criterios\[(\d+)\]\.parametros\.fato$/;

/**
 * A recusa de um critério que compara um dado que o processo não coleta: a mensagem do servidor,
 * que diz qual dado, com a posição do critério. Vale para qualquer `code` que aponte esse campo.
 */
function recusaDoDadoDoCriterio(erro: {
  readonly field: string;
  readonly message?: string;
}): string | null {
  const partes = DADO_DO_CRITERIO.exec(erro.field);
  const mensagem = erro.message?.trim();
  if (partes === null || !mensagem) return null;
  return `Critério de desempate ${Number(partes[1]) + 1}: ${mensagem.replace(/\.$/, '')}.`;
}

/**
 * A recusa do servidor à gravação do desempate, com o critério e a área que o campo aponta, ou
 * `null` quando a tela não tem texto para o `code`.
 */
export function recusaAoGravarODesempate(
  erro: { readonly field: string; readonly code: string; readonly message?: string },
  criterios: readonly CriterioDesempateConfigurado[],
  rotuloDaArea: (codigo: string) => string,
): string | null {
  const texto = RECUSA_AO_GRAVAR_O_DESEMPATE.get(erro.code);
  if (texto === undefined) return recusaDoDadoDoCriterio(erro);
  const alvo = alvoDaRecusa(erro.field, criterios);
  const corpo = textoDaRecusa(texto, alvo, criterios, rotuloDaArea);
  return alvo === null ? comoFrase(corpo) : `Critério de desempate ${alvo.indice + 1}: ${corpo}.`;
}
