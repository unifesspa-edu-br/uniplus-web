import type { CausaDeCampo } from '@uniplus/shared-core/http';
import { comPontoFinal } from '@uniplus/shared-utils';

import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';
import type { CriterioDesempateConfigurado } from '../../processo-seletivo.models';
import {
  mensagemDaApiOu,
  mensagemDaRecusaPeloDesempate,
} from '../classificacao/recusas-da-classificacao';
import {
  desempateUsaAreas,
  desempateUsaEtapa,
  desempateUsaIdadeMinima,
  desempateUsaPredicadoDado,
} from './desempate-para-comando';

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

/** O campo do dado que o critério compara: `classificacao.criterios[i].parametros.dado`. */
const DADO_DO_CRITERIO = /criterios\[(\d+)\]\.parametros\.dado$/;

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
  return `Critério de desempate ${Number(partes[1]) + 1}: ${comPontoFinal(mensagem)}`;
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

/** O campo de um critério que mostra a recusa: a condição reúne o dado, a comparação e o valor. */
export type CampoDoCriterio = 'regra' | 'etapa' | 'idade' | 'condicao' | 'areas';

/** O campo da tela de cada nome que a API ou o rascunho dão a um dado do critério, em minúsculas. */
const CAMPO_DO_NOME: Readonly<Partial<Record<string, CampoDoCriterio>>> = {
  'regra.codigo': 'regra',
  'regra.versao': 'regra',
  regracodigo: 'regra',
  regraversao: 'regra',
  etaparef: 'etapa',
  idademinima: 'idade',
  dado: 'condicao',
  operador: 'condicao',
  valor: 'condicao',
  areas: 'areas',
};

/** Se o campo aparece na tela com a regra que o critério tem. */
const CAMPO_NA_TELA: Readonly<Record<CampoDoCriterio, (regraCodigo: string) => boolean>> = {
  regra: () => true,
  etapa: desempateUsaEtapa,
  idade: desempateUsaIdadeMinima,
  condicao: desempateUsaPredicadoDado,
  areas: desempateUsaAreas,
};

/** Os campos da tela que uma alteração do critério muda. */
export function camposAlterados(alteracao: object): CampoDoCriterio[] {
  const campos = Object.keys(alteracao).map((nome) => campoDoNome(nome));
  return [...new Set(campos.filter((campo) => campo !== undefined))];
}

function campoDoNome(nome: string): CampoDoCriterio | undefined {
  return CAMPO_DO_NOME[nome.toLowerCase()];
}

/** O critério e o resto do caminho depois dele: `criterios[i]` seguido de `.nome` ou `[j]`. */
const CAMINHO_NO_CRITERIO = /criterios\[(\d+)\]((?:\.\w+|\[\d+\])*)$/i;

/**
 * O critério e o campo da tela que a recusa aponta, pelo último nome do caminho; `null` quando esse
 * nome não é de um campo da tela ou o campo não aparece com a regra do critério.
 */
export function campoDaRecusaNaTela(
  caminho: string,
  criterios: readonly CriterioDesempateConfigurado[],
): { readonly indice: number; readonly campo: CampoDoCriterio } | null {
  const [, posicao, resto] = CAMINHO_NO_CRITERIO.exec(caminho) ?? [];
  const criterio = posicao === undefined ? undefined : criterios[Number(posicao)];
  const nomes = (resto ?? '').split('.').map((nome) => nome.replace(/\[\d+\]/g, ''));
  // Só o último nome do caminho diz o campo; `regra.codigo` e `regra.versao` vêm em dois.
  const campo = campoDoNome(nomes.slice(-2).join('.')) ?? campoDoNome(nomes.at(-1) ?? '');
  if (criterio === undefined || campo === undefined) return null;
  return CAMPO_NA_TELA[campo](criterio.regraCodigo) ? { indice: Number(posicao), campo } : null;
}

const RECUSA_DO_CAMPO_SEM_MENSAGEM = 'O servidor recusou este campo. Confira o valor informado.';

/** O texto junto do campo: a frase da tela para o código que ela conhece; senão, a mensagem da API. */
function textoDaRecusaNoCampo(
  erro: { readonly field: string; readonly code: string; readonly message: string },
  criterios: readonly CriterioDesempateConfigurado[],
  rotuloDaArea: (codigo: string) => string,
): string {
  const texto = RECUSA_AO_GRAVAR_O_DESEMPATE.get(erro.code);
  if (texto === undefined) return mensagemDaApiOu(erro, RECUSA_DO_CAMPO_SEM_MENSAGEM);
  const alvo = alvoDaRecusa(erro.field, criterios);
  return comoFrase(textoDaRecusa(texto, alvo, criterios, rotuloDaArea));
}

/** As recusas que cada critério mostra, por campo, com todas as causas do mesmo campo juntas. */
export type RecusasDoCriterio = ReadonlyMap<CampoDoCriterio, string>;

type CausaDoCriterio = { readonly field: string; readonly code: string; readonly message: string };

/**
 * As recusas que a tela mostra junto dos campos dos critérios, pela posição do critério. A frase
 * da tela vale para a causa que é a única do código no campo; com mais de uma, cada uma aparece com
 * a mensagem da API, que as distingue. A causa que não chega a um campo na tela fica de fora, para
 * o resumo do passo.
 */
export function recusasNosCampos(
  erros: readonly CausaDoCriterio[],
  criterios: readonly CriterioDesempateConfigurado[],
  rotuloDaArea: (codigo: string) => string,
): ReadonlyMap<number, RecusasDoCriterio> {
  const naTela = causasNaTela(erros, criterios);
  const textos = new Map<number, Map<CampoDoCriterio, string[]>>();
  for (const { erro, alvo, chave } of naTela) {
    const unica = naTela.filter((outra) => outra.chave === chave).length === 1;
    const texto = textoDaRecusaNoCampo(erro, criterios, rotuloDaArea);
    acrescentar(textos, alvo, unica ? texto : mensagemDaApiOu(erro, texto));
  }
  return new Map([...textos].map(([indice, campos]) => [indice, juntarPorCampo(campos)]));
}

/** As causas que chegam a um campo na tela, com o campo e a chave do código nesse campo. */
function causasNaTela(
  erros: readonly CausaDoCriterio[],
  criterios: readonly CriterioDesempateConfigurado[],
) {
  return erros.flatMap((erro) => {
    const alvo = campoDaRecusaNaTela(erro.field, criterios);
    if (alvo === null) return [];
    return [{ erro, alvo, chave: `${alvo.indice}.${alvo.campo}.${erro.code}` }];
  });
}

function acrescentar(
  textos: Map<number, Map<CampoDoCriterio, string[]>>,
  { indice, campo }: { readonly indice: number; readonly campo: CampoDoCriterio },
  texto: string,
): void {
  const doCriterio = textos.get(indice) ?? new Map<CampoDoCriterio, string[]>();
  doCriterio.set(campo, [...(doCriterio.get(campo) ?? []), texto]);
  textos.set(indice, doCriterio);
}

function juntarPorCampo(
  campos: ReadonlyMap<CampoDoCriterio, readonly string[]>,
): RecusasDoCriterio {
  return new Map([...campos].map(([campo, textos]) => [campo, [...new Set(textos)].join(' ')]));
}

/**
 * O texto no resumo: para um campo reconhecido, a explicação da tela pelo código pode substituir
 * a mensagem da API. Nos demais casos, usa a mensagem com a posição do critério quando conhecida;
 * sem mensagem, usa a explicação da tela quando houver.
 */
export function recusaNoResumoDoDesempate(
  erro: { readonly field: string; readonly code: string; readonly message: string },
  criterios: readonly CriterioDesempateConfigurado[],
  rotuloDaArea: (codigo: string) => string,
): string | null {
  if (!erro.message.trim()) return recusaAoGravarODesempate(erro, criterios, rotuloDaArea);
  if (campoDaRecusaNaTela(erro.field, criterios) !== null) {
    const explicacao = recusaAoGravarODesempate(erro, criterios, rotuloDaArea);
    if (explicacao !== null) return explicacao;
  }
  const [, posicao] = CAMINHO_NO_CRITERIO.exec(erro.field) ?? [];
  return posicao === undefined
    ? erro.message
    : `Critério de desempate ${Number(posicao) + 1}: ${erro.message}`;
}
