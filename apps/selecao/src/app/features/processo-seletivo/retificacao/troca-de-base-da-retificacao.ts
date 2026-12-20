import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { reaplicarEdicoesDeBancasERecursos } from './configuracao-preparada/reaplicacao-de-bancas-e-recursos';
import { reaplicarEdicoesDaConferencia } from './configuracao-preparada/reaplicacao-da-conferencia';
import {
  encontrarParte,
  listarDatas,
  mesmaData,
  valoresIguais,
  type DataAlterada,
  type DatasDaParte,
  type IdentificacaoDaData,
} from './datas-da-retificacao';
import { identificadorSubstituido, reaplicarIdentificador } from './reaplicacao-do-identificador';
import type { DataQueMudouNaBase } from './retificacao-em-edicao';
import type { VersaoBaseDaRetificacao } from './versao-base-da-retificacao';
import type { InclusaoEmConflito } from './configuracao-preparada/conflitos-com-edicao';

export function prepararTroca(
  datas: readonly DataQueMudouNaBase[],
  inclusoesEmConflito: readonly InclusaoEmConflito[],
  edicoes: ReturnType<typeof prepararEdicoes>,
) {
  return { datas, inclusoesEmConflito, ...edicoes.identificador };
}

export function prepararEdicoes(
  base: DocumentoDaConfiguracao | undefined,
  novaBase: DocumentoDaConfiguracao,
  editado: DocumentoDaConfiguracao | null,
) {
  const bancas = reaplicarEdicoesDeBancasERecursos(base, novaBase, editado);
  const conferencia = reaplicarEdicoesDaConferencia(base, novaBase, editado);
  return {
    identificador: identificadorSubstituido(base, novaBase, editado),
    conflitos: [...bancas.conflitos, ...conferencia.conflitos],
    aplicar: (documento: DocumentoDaConfiguracao) =>
      reaplicarIdentificador(conferencia.aplicar(bancas.aplicar(documento)), base, editado),
  };
}

function mudancaDaDataAlterada(
  alteracao: DataAlterada,
  partes: readonly DatasDaParte[],
): DataQueMudouNaBase[] {
  const parte = encontrarParte(alteracao, partes);
  const agora = parte?.[alteracao.campo];
  if (parte && (valoresIguais(alteracao.antes, agora) || valoresIguais(alteracao.depois, agora)))
    return [];
  return [descreverMudanca(alteracao, parte)];
}

function mudancaDaDataIncompleta(
  alteracao: DataAlterada,
  partes: readonly DatasDaParte[],
): DataQueMudouNaBase[] {
  const parte = encontrarParte(alteracao, partes);
  if (parte && valoresIguais(alteracao.antes, parte[alteracao.campo])) return [];
  return [{ ...descreverMudanca(alteracao, parte), incompleta: true }];
}

function descreverMudanca(
  alteracao: DataAlterada,
  parte: DatasDaParte | undefined,
): DataQueMudouNaBase {
  return {
    parte: alteracao.parte,
    chave: alteracao.chave,
    nome: parte?.nome ?? alteracao.nome,
    campo: alteracao.campo,
    aoAbrirEra: alteracao.antes,
    agoraE: parte?.[alteracao.campo],
    voceInformou: alteracao.depois,
    retirada: !parte,
  };
}

export function compararDatas(
  base: VersaoBaseDaRetificacao | null,
  alteracoes: readonly DataAlterada[],
  incompletas: readonly IdentificacaoDaData[],
  partes: readonly DatasDaParte[],
): DataQueMudouNaBase[] {
  const datasIncompletas = prepararDatasIncompletas(base, incompletas);
  const completas = excluirDatasIncompletas(alteracoes, datasIncompletas);
  return [
    ...completas.flatMap((alteracao) => mudancaDaDataAlterada(alteracao, partes)),
    ...datasIncompletas.flatMap((alteracao) => mudancaDaDataIncompleta(alteracao, partes)),
  ];
}

function prepararDatasIncompletas(
  base: VersaoBaseDaRetificacao | null,
  incompletas: readonly IdentificacaoDaData[],
): DataAlterada[] {
  const anteriores = base ? listarDatas(base.documento) : [];
  return incompletas.flatMap(({ parte, campo }) => {
    const anterior = encontrarParte(parte, anteriores);
    return anterior ? [{ ...anterior, campo, antes: anterior[campo], depois: undefined }] : [];
  });
}

function excluirDatasIncompletas(
  alteracoes: readonly DataAlterada[],
  incompletas: readonly DataAlterada[],
): readonly DataAlterada[] {
  return alteracoes.filter(
    (alteracao) =>
      !incompletas.some((incompleta) =>
        mesmaData(
          { parte: alteracao, campo: alteracao.campo },
          { parte: incompleta, campo: incompleta.campo },
        ),
      ),
  );
}
