import type { AnaliseComBancasDto, BancaDaAnaliseDto } from '@uniplus/shared-data/selecao';
import { codigoComNome } from '@uniplus/shared-utils';

import { atendimentoPorExtenso } from '../../../processo-seletivo/retificacao/bancas/modalidades-da-banca-no-resumo';
import { comInicialMaiuscula } from '../../../processo-seletivo/retificacao/configuracao-preparada/situacao-no-arquivo';
import { descricaoDaRegra } from '../../../processo-seletivo/wizard/shared/deliberacao/descricao-da-regra';
import { regraDoDto } from '../../../processo-seletivo/wizard/shared/deliberacao/regra-de-deliberacao-contrato';
import { recursosDoEdital } from './descricao-do-recurso';

export interface RegraDoEdital {
  readonly termo: string;
  readonly texto: string;
  /** Detalha o texto quando ele só resume: os nomes das modalidades têm vírgula. */
  readonly itens?: readonly string[];
}

function quemPassa(analise: AnaliseComBancasDto): RegraDoEdital {
  const { modalidadesAtendidas: atendidas, atendeTodasAsModalidades: todas } = analise;
  const termo = 'Modalidades atendidas';
  if (atendidas.length === 0)
    return { termo, texto: 'O edital não informa as modalidades desta banca' };
  const codigos = atendidas.map(({ codigo }) => codigo);
  const nomes = new Map(atendidas.map(({ codigo, nome }) => [codigo, nome]));
  const frase = atendimentoPorExtenso(codigos, nomes, todas ? codigos : []);
  const regra = { termo, texto: comInicialMaiuscula(frase) };
  return codigos.length > 1
    ? { ...regra, itens: atendidas.map(({ codigo, nome }) => codigoComNome(codigo, nome)) }
    : regra;
}

function composicaoEDecisao(banca: BancaDaAnaliseDto): RegraDoEdital {
  const texto = descricaoDaRegra(regraDoDto(banca.regraDeDeliberacao));
  return { termo: 'Composição e forma de decidir', texto: comInicialMaiuscula(texto) };
}

function vicePresidencia({ regraDeDeliberacao }: BancaDaAnaliseDto): readonly RegraDoEdital[] {
  const permite = regraDeDeliberacao?.temVicePresidente;
  if (permite == null) return [];
  const texto = permite
    ? 'Permite designar vice-presidente'
    : 'Não permite designar vice-presidente';
  return [{ termo: 'Vice-presidência', texto }];
}

function recursoNestaBanca(banca: BancaDaAnaliseDto): readonly RegraDoEdital[] {
  const frases = [
    banca.encerraRecursoNaPrimeiraInstancia && 'O recurso se encerra na 1ª instância.',
    banca.impedeQuemAvaliouDeJulgarORecurso && 'Quem avaliou não julga o recurso.',
  ].filter(Boolean);
  return frases.length ? [{ termo: 'Recurso nesta banca', texto: frases.join(' ') }] : [];
}

function ausencia({ consequenciaDaAusencia }: BancaDaAnaliseDto): readonly RegraDoEdital[] {
  return consequenciaDaAusencia
    ? [{ termo: 'Consequência da ausência', texto: consequenciaDaAusencia.rotulo }]
    : [];
}

function regrasDaBanca(banca: BancaDaAnaliseDto): readonly RegraDoEdital[] {
  return [
    composicaoEDecisao(banca),
    ...vicePresidencia(banca),
    ...ausencia(banca),
    ...recursoNestaBanca(banca),
  ];
}

/** O que o edital fixa para a análise e vale para qualquer banca que a faça. */
export function regrasDoEdital(
  analise: AnaliseComBancasDto,
  nomesDosAtos: ReadonlyMap<string, string>,
): readonly RegraDoEdital[] {
  const declarada = analise.bancas.find(({ bancaId }) => bancaId === analise.bancaDeclaradaId);
  return [
    quemPassa(analise),
    ...(declarada ? regrasDaBanca(declarada) : []),
    ...recursosDoEdital(analise, nomesDosAtos),
  ];
}
