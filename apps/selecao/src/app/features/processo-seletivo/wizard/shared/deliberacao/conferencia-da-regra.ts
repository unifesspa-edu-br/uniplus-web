import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';
import { inteiroDoCampo } from '../numero-do-campo';
import {
  ehColegiada,
  modoConhecido,
  pedeDesempate,
  pedeResultadoSemUnanimidade,
  quorumSegueOsIntegrantes,
  type CampoDaRegra,
} from './regra-de-deliberacao';

export interface ProblemaDaRegra {
  readonly campo: CampoDaRegra;
  readonly mensagem: string;
}

const MAIOR_QUANTIDADE_DA_API = 2_147_483_647;

const MENSAGEM: Readonly<Record<string, string>> = {
  integrantes: 'Informe quantos titulares a banca tem: um número inteiro, de 1 até 2.147.483.647.',
  suplentes: 'Informe quantos suplentes a banca tem, de 0 até 2.147.483.647.',
  quorum: 'O quórum é um número inteiro de 1 até o número de integrantes.',
  criterio: 'Escolha o critério: maioria simples, maioria absoluta ou unanimidade.',
  encerramento: 'Diga como a votação se encerra.',
  desempate: 'Escolha o desempate: voto da presidência ou nova votação.',
  semUnanimidade: 'Diga o que vale quando não há unanimidade.',
};

const MENSAGEM_DUAS_FORMAS = 'Declare só o número de titulares ou só a faixa, não os dois.';

type Conferencia = readonly [falha: boolean, campo: CampoDaRegra];

/** Os campos cuja conferência falhou, cada um com a orientação que lhe cabe. */
const falhas = (...conferencias: readonly Conferencia[]): readonly ProblemaDaRegra[] =>
  conferencias
    .filter(([falha]) => falha)
    .map(([, campo]) => ({ campo, mensagem: MENSAGEM[campo] }));

const quantidadeAceitaPelaApi = (quantidade: number | null): quantidade is number =>
  quantidade !== null && quantidade <= MAIOR_QUANTIDADE_DA_API;

function problemasDosTitulares(regra: RegraDeDeliberacaoDaBanca): readonly ProblemaDaRegra[] {
  if (regra.faixaDeIntegrantes && regra.integrantes !== '') {
    return [{ campo: 'integrantes', mensagem: MENSAGEM_DUAS_FORMAS }];
  }
  if (regra.faixaDeIntegrantes && !ehColegiada(regra)) return [];
  const integrantes = inteiroDoCampo(regra.integrantes);
  return falhas([!quantidadeAceitaPelaApi(integrantes) || integrantes < 1, 'integrantes']);
}

function problemasDaComposicao(regra: RegraDeDeliberacaoDaBanca): readonly ProblemaDaRegra[] {
  return [
    ...problemasDosTitulares(regra),
    ...falhas([!quantidadeAceitaPelaApi(inteiroDoCampo(regra.suplentes)), 'suplentes']),
  ];
}

function quorumForaDoIntervalo(regra: RegraDeDeliberacaoDaBanca): boolean {
  if (quorumSegueOsIntegrantes(regra)) return false;
  const quorum = inteiroDoCampo(regra.quorum);
  const integrantes = inteiroDoCampo(regra.integrantes) ?? 0;
  return quorum === null || quorum < 1 || quorum > integrantes;
}

function problemasDaVotacao(regra: RegraDeDeliberacaoDaBanca): readonly ProblemaDaRegra[] {
  return falhas(
    [regra.criterio === '', 'criterio'],
    [regra.encerramento === '', 'encerramento'],
    [quorumForaDoIntervalo(regra), 'quorum'],
    [pedeDesempate(regra) && regra.desempate === '', 'desempate'],
    [pedeResultadoSemUnanimidade(regra) && regra.semUnanimidade === '', 'semUnanimidade'],
  );
}

/** Os campos da regra declarada que a API recusaria; a regra ausente não é problema do rascunho. */
export function problemasDaRegra(regra: RegraDeDeliberacaoDaBanca): readonly ProblemaDaRegra[] {
  if (!modoConhecido(regra)) return [];
  return [
    ...problemasDaComposicao(regra),
    ...(ehColegiada(regra) ? problemasDaVotacao(regra) : []),
  ];
}

/** O que a conferência acusa, por campo; a regra ausente não acusa nada. */
export function problemasDaRegraPorCampo(
  regra: RegraDeDeliberacaoDaBanca | null,
): ReadonlyMap<CampoDaRegra, string> {
  const problemas = regra === null ? [] : problemasDaRegra(regra);
  return new Map(problemas.map(({ campo, mensagem }) => [campo, mensagem]));
}
