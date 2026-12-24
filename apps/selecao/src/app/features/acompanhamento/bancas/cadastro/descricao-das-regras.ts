import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { codigoComNome } from '@uniplus/shared-utils';

import { atendimentoPorExtenso } from '../../../processo-seletivo/retificacao/bancas/modalidades-da-banca-no-resumo';
import { comInicialMaiuscula } from '../../../processo-seletivo/retificacao/configuracao-preparada/situacao-no-arquivo';
import { descricaoDaRegra } from '../../../processo-seletivo/wizard/shared/deliberacao/descricao-da-regra';
import { regraDoDto } from '../../../processo-seletivo/wizard/shared/deliberacao/regra-de-deliberacao-contrato';

/** A banca como o processo publicado a declara, na fase ou na etapa. */
export type BancaDoEdital = ProcessoSeletivoDto['etapas'][number]['bancas'][number];

/** As modalidades do processo publicado: os códigos, na ordem do quadro, e o nome de cada um. */
export interface ModalidadesPublicadas {
  readonly codigos: readonly string[];
  readonly nomes: ReadonlyMap<string, string>;
}

export interface RegraDoEdital {
  readonly termo: string;
  readonly texto: string;
  /** Detalha o texto quando ele só conta: os nomes das modalidades têm vírgula. */
  readonly itens?: readonly string[];
}

export function modalidadesPublicadas(
  processo: Pick<ProcessoSeletivoDto, 'distribuicaoVagas'>,
): ModalidadesPublicadas {
  const doQuadro = processo.distribuicaoVagas.flatMap((distribuicao) => distribuicao.modalidades);
  const nomes = new Map(doQuadro.map(({ codigo, nome }) => [codigo, nome]));
  return { codigos: [...nomes.keys()], nomes };
}

function quemPassa(banca: BancaDoEdital, { codigos, nomes }: ModalidadesPublicadas): RegraDoEdital {
  const citadas = [...new Set(banca.modalidadesDaConvocacao ?? [])];
  const atendidas = atendimentoPorExtenso(banca.modalidadesDaConvocacao, nomes, codigos);
  const regra = { termo: 'Modalidades atendidas', texto: comInicialMaiuscula(atendidas) };
  return citadas.length > 1
    ? { ...regra, itens: citadas.map((codigo) => codigoComNome(codigo, nomes.get(codigo))) }
    : regra;
}

function composicaoEDecisao(banca: BancaDoEdital): RegraDoEdital {
  const texto = descricaoDaRegra(regraDoDto(banca.regraDeDeliberacao));
  return { termo: 'Composição e forma de decidir', texto: comInicialMaiuscula(texto) };
}

function vicePresidencia({ regraDeDeliberacao }: BancaDoEdital): readonly RegraDoEdital[] {
  const permite = regraDeDeliberacao?.temVicePresidente;
  if (permite == null) return [];
  const texto = permite
    ? 'Permite designar vice-presidente'
    : 'Não permite designar vice-presidente';
  return [{ termo: 'Vice-presidência', texto }];
}

function recurso(banca: BancaDoEdital): readonly RegraDoEdital[] {
  const frases = [
    banca.encerraRecursoNaPrimeiraInstancia && 'O recurso se encerra na 1ª instância.',
    banca.impedeQuemAvaliouDeJulgarORecurso && 'Quem avaliou não julga o recurso.',
  ].filter(Boolean);
  return frases.length ? [{ termo: 'Recurso', texto: frases.join(' ') }] : [];
}

function ausencia({ consequenciaDaAusencia }: BancaDoEdital): readonly RegraDoEdital[] {
  return consequenciaDaAusencia
    ? [{ termo: 'Consequência da ausência', texto: consequenciaDaAusencia.rotulo }]
    : [];
}

/** O que o edital fixa para a análise e vale para qualquer banca que a faça. */
export function regrasDoEdital(
  banca: BancaDoEdital,
  modalidades: ModalidadesPublicadas,
): readonly RegraDoEdital[] {
  return [
    quemPassa(banca, modalidades),
    composicaoEDecisao(banca),
    ...vicePresidencia(banca),
    ...ausencia(banca),
    ...recurso(banca),
  ];
}
