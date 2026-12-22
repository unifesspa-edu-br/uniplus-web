import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import {
  type AvaliacaoDaInscricaoRequest,
  type InscricaoDto,
  type InscricaoRequest,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import {
  type FormularioDosTermos,
  type OcorrenciasDosGrupos,
  aceitesDosTermos,
  ocorrenciasDosGrupos,
} from '../corpo-do-formulario';

/** As ofertas de curso escolhidas na tela: a 2ª só existe com a 1ª. */
export interface OfertasEscolhidas {
  readonly ofertaCursoId: string | null;
  readonly ofertaCursoSegundaOpcaoId: string | null;
}

/**
 * As respostas como o servidor as mescla ao gravado. A resposta que o candidato apagou vai como
 * `null`: ausente do corpo, o servidor manteria a gravada. O nome social da conta só vai quando o
 * candidato escolhe usá-lo: com a recusa, a resposta vai nula, e a inscrição não guarda um nome que
 * ele não quis usar.
 */
function respostasDoCorpo(
  inscricao: InscricaoDto,
  simulacao: SimulacaoDoFormulario,
): Record<string, unknown> {
  const respostas: Record<string, unknown> = { ...(simulacao.respostas ?? {}) };
  for (const dado of Object.keys(inscricao.formulario.respostas)) {
    if (!(dado in respostas)) respostas[dado] = null;
  }
  if ('NOME_SOCIAL' in respostas && respostas['DESEJA_NOME_SOCIAL'] !== true) {
    respostas['NOME_SOCIAL'] = null;
  }
  return respostas;
}

/**
 * As ocorrências dos grupos como o servidor as mescla ao gravado. O grupo que o candidato removeu vai
 * como lista vazia: ausente do corpo, o servidor manteria as ocorrências gravadas; enviado, ele as
 * substitui.
 */
function gruposDoCorpo(
  inscricao: InscricaoDto,
  simulacao: SimulacaoDoFormulario,
): OcorrenciasDosGrupos {
  const grupos = ocorrenciasDosGrupos(simulacao);
  for (const codigo of Object.keys(inscricao.formulario.grupos)) {
    if (simulacao.grupos?.[codigo] == null) grupos[codigo] = [];
  }
  return grupos;
}

/** O corpo da consulta de avaliação: as respostas da tela e as ofertas escolhidas nela, ou `null`. */
export function corpoDaAvaliacao(
  inscricao: InscricaoDto,
  simulacao: SimulacaoDoFormulario,
  ofertas: OfertasEscolhidas,
): AvaliacaoDaInscricaoRequest {
  return {
    respostas: respostasDoCorpo(inscricao, simulacao),
    grupos: gruposDoCorpo(inscricao, simulacao),
    ...ofertas,
  };
}

/**
 * O corpo do salvar e do envio: o da avaliação e os termos aceitos de todos os formulários, com a versão
 * que cada um publica. O servidor troca os aceites por inteiro, então todos vão a cada gravação.
 */
export function corpoDaGravacao(
  corpo: AvaliacaoDaInscricaoRequest,
  termosAceitos: ReadonlyMap<string, readonly string[]>,
  formularios: readonly FormularioDosTermos[],
  ofertaCursoListaDeEsperaId: string | null = null,
): InscricaoRequest {
  return {
    ...corpo,
    ofertaCursoId: corpo.ofertaCursoId ?? null,
    ofertaCursoListaDeEsperaId,
    aceites: aceitesDosTermos(termosAceitos, formularios),
  };
}

/** O que só o candidato grava; enviar ou remover documento não muda nada disso. */
export function mesmoConteudoGravado(a: InscricaoDto, b: InscricaoDto): boolean {
  const gravado = (i: InscricaoDto): unknown[] => [
    i.situacao.codigo,
    i.formulario.versaoFormularioId,
    i.escolhasDeCurso.ofertaCursoId,
    i.escolhasDeCurso.ofertaCursoSegundaOpcaoId,
    i.escolhasDeCurso.ofertaCursoListaDeEsperaId ?? null,
    i.formulario.respostas,
    i.formulario.grupos,
    i.formulario.aceites,
  ];
  return conteudoIgualSemOrdemDeChaves(gravado(a), gravado(b));
}

/** O que o leitor de tela ouve quando a releitura mostra que a gravação aconteceu. */
export function confirmacaoDaGravacao(inscricao: InscricaoDto): string {
  if (inscricao.situacao.codigo !== SituacaoInscricaoCodigo.ENVIADA) return 'Rascunho salvo.';
  return inscricao.numeroInscricao
    ? `Inscrição enviada. Número ${inscricao.numeroInscricao}.`
    : 'Inscrição enviada.';
}
