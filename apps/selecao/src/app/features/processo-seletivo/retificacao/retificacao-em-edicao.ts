import { Injectable, computed, signal } from '@angular/core';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

import { reservasComAsChavesDe, type ReservasDeChaves } from '../wizard/documento/chaves-tomadas';
import type { EdicaoDoDocumento } from '../wizard/documento/edicoes/secao-do-documento';
import { versoesDiferentes } from '../wizard/shared/comparacao-de-versoes-do-processo';
import { campoDoInstante } from '../wizard/shared/fuso-institucional';
import {
  datasAlteradas,
  editarData,
  encontrarParte,
  listarDatas,
  mesmaData,
  valoresIguais,
  type DataAlterada,
  type DatasDaParte,
  type IdentificacaoDaData,
} from './datas-da-retificacao';
import type { VersaoBaseDaRetificacao } from './versao-base-da-retificacao';

export interface DataQueMudouNaBase {
  readonly parte: DataAlterada['parte'];
  readonly chave: string;
  readonly nome: string;
  readonly campo: DataAlterada['campo'];
  readonly aoAbrirEra: string | null | undefined;
  readonly agoraE: string | null | undefined;
  readonly voceInformou: string | null | undefined;
  readonly retirada: boolean;
  readonly incompleta?: boolean;
}

/**
 * O documento que a pessoa edita numa retificação, em memória, e a versão de que ele parte. Nada
 * é gravado durante a edição: o estado vive só neste serviço, provido pela página, e some com ela.
 */
@Injectable()
export class RetificacaoEmEdicao {
  readonly revisaoDaEdicao = signal(0);
  readonly base = signal<VersaoBaseDaRetificacao | null>(null);
  readonly documento = signal<DocumentoDaConfiguracao | null>(null);

  /**
   * As chaves da versão base e as das partes criadas na edição: uma parte nova não reaproveita a
   * chave de outra que já saiu, nem a de uma que a edição criou e depois retirou.
   */
  readonly reservas = signal<ReservasDeChaves | null>(null);

  readonly alteracoes = computed(() => {
    const base = this.base();
    const documento = this.documento();
    return base && documento ? datasAlteradas(base.documento, documento) : [];
  });

  /** O documento difere da base. Edição desfeita volta a `false`. */
  readonly alterada = computed(() => {
    const base = this.base();
    return base !== null && versoesDiferentes(this.documento(), base.documento);
  });

  /** Começa a edição sobre uma versão lida, descartando o que havia. */
  abrir(base: VersaoBaseDaRetificacao): void {
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.base.set(base);
    this.documento.set(base.documento);
    this.reservas.set(reservasDaBase(base));
  }

  trocarBase(
    novaBase: VersaoBaseDaRetificacao,
    incompletas: readonly IdentificacaoDaData[] = [],
  ): readonly DataQueMudouNaBase[] {
    const alteracoes = this.alteracoes();
    const partes = listarDatas(novaBase.documento);
    const mudancas = compararDatas(this.base(), alteracoes, incompletas, partes);
    this.base.set(novaBase);
    this.documento.set(novaBase.documento);
    this.reservas.set(reservasDaBase(novaBase));
    for (const alteracao of alteracoes) this.reaplicarData(alteracao, partes);
    return mudancas;
  }

  private reaplicarData(alteracao: DataAlterada, partes: readonly DatasDaParte[]): void {
    const parte = encontrarParte(alteracao, partes);
    if (!parte || valoresIguais(alteracao.depois, parte[alteracao.campo])) return;
    const valor = alteracao.depois ? campoDoInstante(alteracao.depois) : '';
    this.aplicar(editarData(parte, alteracao.campo, valor, parte));
  }

  /** Aplica uma edição pura ao documento; sem base aberta, não há o que editar. */
  aplicar(edicao: EdicaoDoDocumento): void {
    if (this.base() === null) return;
    this.documento.update((atual) => (atual === null ? atual : edicao(atual)));
    const editado = this.documento();
    if (editado !== null)
      this.reservas.update((atuais) => atuais && reservasComAsChavesDe(atuais, editado));
  }

  /** Volta o documento à base; a base e o ETag continuam os mesmos. */
  descartar(): void {
    const base = this.base();
    if (base === null) return;
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.documento.set(base.documento);
    this.reservas.set(reservasDaBase(base));
  }

  /** Esquece base e documento, quando a página passa a outro processo. */
  fechar(): void {
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.base.set(null);
    this.documento.set(null);
    this.reservas.set(null);
  }
}

function reservasDaBase(base: VersaoBaseDaRetificacao): ReservasDeChaves {
  return { original: base.documento, criadas: [] };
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

function compararDatas(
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
