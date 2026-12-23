import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import {
  type AvaliacaoDaInscricaoRequest,
  type FormularioApresentadoDoProcessoDto,
  type InscricaoDto,
  type InscricaoRequest,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

/** As ofertas de curso escolhidas na tela: a 2ª só existe com a 1ª. */
export interface OfertasEscolhidas {
  readonly ofertaCursoId: string | null;
  readonly ofertaCursoSegundaOpcaoId: string | null;
}

type FormularioGravado = InscricaoDto['formulario'];
type GruposDoCorpo = Record<string, { id: string; respostas: Record<string, unknown> }[]>;

/**
 * As respostas como o servidor as mescla ao gravado. A resposta que o candidato apagou vai como
 * `null`: ausente do corpo, o servidor manteria a gravada. O nome social da conta só vai quando o
 * candidato escolhe usá-lo: com a recusa, a resposta vai nula, e a inscrição não guarda um nome que
 * ele não quis usar.
 */
function respostasDoCorpo(
  gravadas: FormularioGravado['respostas'],
  simulacao: SimulacaoDoFormulario,
): Record<string, unknown> {
  const respostas: Record<string, unknown> = { ...(simulacao.respostas ?? {}) };
  for (const dado of Object.keys(gravadas)) {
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
  gravados: FormularioGravado['grupos'],
  simulacao: SimulacaoDoFormulario,
): GruposDoCorpo {
  const grupos: GruposDoCorpo = Object.fromEntries(
    Object.entries(simulacao.grupos ?? {}).map(([codigo, ocorrencias]) => [
      codigo,
      (ocorrencias ?? []).map((o) => ({ id: o.id, respostas: o.respostas ?? {} })),
    ]),
  );
  for (const codigo of Object.keys(gravados)) {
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
    respostas: respostasDoCorpo(inscricao.formulario.respostas, simulacao),
    grupos: gruposDoCorpo(inscricao.formulario.grupos, simulacao),
    ...ofertas,
  };
}

type AceiteDoTermo = NonNullable<InscricaoRequest['aceites']>[number];
type FormularioDosTermos = Pick<FormularioApresentadoDoProcessoDto, 'codigo' | 'formulario'>;

type TermoDoFormulario = FormularioDosTermos['formulario']['termos'][number];

function aceiteDoTermo(formularioCodigo: string, termo: TermoDoFormulario): AceiteDoTermo {
  return {
    formularioCodigo,
    codigo: termo.codigo,
    versaoId: termo.versaoId,
    hashVersao: termo.conteudo.hashVersao,
  };
}

/** Cada aceite leva o código do formulário que publica o termo. */
function aceitesDosTermos(
  termosAceitos: ReadonlyMap<string, readonly string[]>,
  formularios: readonly FormularioDosTermos[],
): InscricaoRequest['aceites'] {
  return formularios.flatMap((formulario) => {
    const termos = new Map(formulario.formulario.termos.map((t) => [t.codigo, t]));
    return (termosAceitos.get(formulario.codigo) ?? []).flatMap((codigo) => {
      const termo = termos.get(codigo);
      return termo ? [aceiteDoTermo(formulario.codigo, termo)] : [];
    });
  });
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
