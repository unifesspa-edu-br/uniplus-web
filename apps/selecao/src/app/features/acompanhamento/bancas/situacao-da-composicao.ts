import type {
  ComposicaoDaBancaDto,
  DesignacaoDaComposicaoDto,
  SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
} from '@uniplus/shared-data/selecao';

/** Quem está na presidência no momento da consulta, e se é por substituição registrada. */
export interface PresidenciaNoMomento {
  readonly nome: string | null;
  readonly porSubstituicao: boolean;
}

function ehPresidenciaTitular(designacao: DesignacaoDaComposicaoDto): boolean {
  return (
    designacao.funcao.codigo === FuncaoNaBancaCodigo.PRESIDENCIA &&
    designacao.titularidade.codigo === TitularidadeNaBancaCodigo.TITULAR &&
    designacao.vigente
  );
}

function substituicaoEmCurso(
  composicao: ComposicaoDaBancaDto,
  presidencia: DesignacaoDaComposicaoDto,
): SubstituicaoNaBancaDto | undefined {
  const agora = Date.parse(composicao.consultadaEm);
  return composicao.substituicoes.find(
    (item) =>
      item.designacaoSubstituidaId === presidencia.designacaoId &&
      Date.parse(item.iniciadaEm) <= agora &&
      agora < Date.parse(item.encerradaEm),
  );
}

/**
 * Quem preside a banca na hora em que a API consultou: a presidência vigente ou, durante uma
 * substituição registrada, quem a substitui. A hora é a do servidor (`consultadaEm`), não a do
 * navegador. Devolve `null` quando a composição não tem presidência vigente.
 */
export function presidenciaNoMomento(
  composicao: ComposicaoDaBancaDto,
): PresidenciaNoMomento | null {
  const presidencia = composicao.designacoes.find(ehPresidenciaTitular);
  if (presidencia === undefined) return null;
  const substituicao = substituicaoEmCurso(composicao, presidencia);
  if (substituicao === undefined) return { nome: presidencia.nome, porSubstituicao: false };
  return {
    nome: nomeDaDesignacao(composicao, substituicao.designacaoSubstitutaId, null),
    porSubstituicao: true,
  };
}

const ORDEM_DAS_FUNCOES: readonly string[] = [
  FuncaoNaBancaCodigo.PRESIDENCIA,
  FuncaoNaBancaCodigo.VICE_PRESIDENCIA,
  FuncaoNaBancaCodigo.INTEGRANTE,
];
const ORDEM_DAS_TITULARIDADES: readonly string[] = [
  TitularidadeNaBancaCodigo.TITULAR,
  TitularidadeNaBancaCodigo.SUPLENTE,
];

function comparar(a: DesignacaoDaComposicaoDto, b: DesignacaoDaComposicaoDto): number {
  return (
    ORDEM_DAS_TITULARIDADES.indexOf(a.titularidade.codigo) -
      ORDEM_DAS_TITULARIDADES.indexOf(b.titularidade.codigo) ||
    ORDEM_DAS_FUNCOES.indexOf(a.funcao.codigo) - ORDEM_DAS_FUNCOES.indexOf(b.funcao.codigo) ||
    (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR') ||
    Date.parse(a.vigenteDe) - Date.parse(b.vigenteDe)
  );
}

/** Titulares antes dos suplentes; em cada grupo, presidência, vice-presidência e integrantes, por nome. */
export function integrantesEmOrdem(
  composicao: ComposicaoDaBancaDto,
): readonly DesignacaoDaComposicaoDto[] {
  return [...composicao.designacoes].sort(comparar);
}

/** O que aparece no lugar do nome quando a designação não traz nome. */
export const PESSOA_SEM_NOME = 'Pessoa sem nome informado';

/** Limites que a API confere nos pedidos da composição; os campos e os textos usam estes valores. */
export const LIMITE_DA_CONTA = 255;
export const LIMITE_DA_PORTARIA = 60;
export const LIMITE_DO_MOTIVO = 500;

/** A orientação para um campo de texto com limite de caracteres. */
export function textoDoLimite(limite: number): string {
  return `Use até ${limite} caracteres.`;
}

/** O nome de quem tem a designação; sem nome informado, o texto indicado por quem chama. */
export function nomeDaDesignacao<T extends string | null>(
  composicao: ComposicaoDaBancaDto,
  designacaoId: string,
  semNome: T,
): string | T {
  const designacao = composicao.designacoes.find((item) => item.designacaoId === designacaoId);
  return designacao?.nome ?? semNome;
}

/** Quem ainda está em montagem: pode ser retirado e passa a valer com a confirmação. */
export function estaEmMontagem(designacao: DesignacaoDaComposicaoDto): boolean {
  return designacao.estado.codigo === EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM;
}

export function quantosEmMontagem(composicao: ComposicaoDaBancaDto): number {
  return composicao.designacoes.filter(estaEmMontagem).length;
}

/** A designação já foi confirmada com a portaria e ainda não foi revogada. */
export function estaDesignada(designacao: DesignacaoDaComposicaoDto): boolean {
  return designacao.estado.codigo === EstadoDaDesignacaoNaBancaCodigo.DESIGNADA;
}
