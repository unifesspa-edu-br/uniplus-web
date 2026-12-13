import { EntradasInvalidasDaRetificacao } from './entradas-invalidas-da-retificacao';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';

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
import { FormularioDasDatas } from './formulario-das-datas';
import {
  ALTERACOES_DAS_EXIGENCIAS_VAZIAS,
  type AlteracoesDasExigencias,
} from './exigencias/alteracoes-das-exigencias';
import { documentoComAsExigencias } from './exigencias/documento-com-as-exigencias';
import { contextoDosNomes } from './contexto-dos-nomes-da-retificacao';
import { documentoComCarga } from './configuracao-preparada/documento-com-carga';
import { reaplicarEdicoesDeBancasERecursos } from './configuracao-preparada/reaplicacao-de-bancas-e-recursos';
import { reaplicarEdicoesDaConferencia } from './configuracao-preparada/reaplicacao-da-conferencia';
import { reaplicarInclusoes } from './configuracao-preparada/reaplicacao-das-inclusoes';
import type { InclusaoEmConflito } from './configuracao-preparada/conflitos-com-edicao';
import { recuperarInclusao } from './configuracao-preparada/recuperacao-de-inclusao';
import { identificadorSubstituido, reaplicarIdentificador } from './reaplicacao-do-identificador';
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
export interface ResultadoDaTrocaDeBase {
  readonly identificadorDescartado?: string;
  readonly datas: readonly DataQueMudouNaBase[];
  readonly inclusoesEmConflito: readonly InclusaoEmConflito[];
}
/**
 * O documento que a pessoa edita numa retificação, em memória, e a versão de que ele parte. Nada
 * é gravado durante a edição: o estado vive só neste serviço, provido pela página, e some com ela.
 */
@Injectable()
export class RetificacaoEmEdicao {
  readonly entradasInvalidas =
    inject(EntradasInvalidasDaRetificacao, { optional: true }) ??
    new EntradasInvalidasDaRetificacao();
  readonly revisaoDaEdicao = signal(0);
  readonly faseDasExigenciasNovas = signal('');
  readonly base = signal<VersaoBaseDaRetificacao | null>(null);
  private readonly documentoInterno = signal<DocumentoDaConfiguracao | null>(null);
  private readonly edicaoPendente = signal<DocumentoDaConfiguracao | null>(null);
  readonly inclusoesPendentes = this.edicaoPendente.asReadonly();
  private readonly exigenciasInternas = signal<AlteracoesDasExigencias>(
    ALTERACOES_DAS_EXIGENCIAS_VAZIAS,
  );
  readonly alteracoesDasExigencias = this.exigenciasInternas.asReadonly();
  readonly documento = computed(() => {
    const documento = this.documentoInterno();
    return documento && documentoComAsExigencias(documento, this.alteracoesDasExigencias());
  });
  private readonly exigenciasRetiradasAntes = signal<readonly DocumentoDaConfiguracaoExigencia[]>(
    [],
  );
  readonly contextoDoNomeDasExigencias = computed(() => {
    const base = this.base()?.documento;
    return contextoDosNomes(base, this.documento(), this.exigenciasRetiradasAntes());
  });
  registrarExigenciasRetiradasAntes(exigencias: readonly DocumentoDaConfiguracaoExigencia[]): void {
    this.exigenciasRetiradasAntes.set(exigencias);
  }
  readonly datas = new FormularioDasDatas(
    (parte, campo, texto) => this.editarData(parte, campo, texto),
    this.entradasInvalidas,
  );
  private readonly valorDasDatas = toSignal(
    this.datas.formulario.valueChanges.pipe(map(() => this.datas.formulario.getRawValue())),
    { initialValue: this.datas.formulario.getRawValue() },
  );
  readonly faltasDasDatas = computed(() => {
    this.valorDasDatas();
    const documento = this.documento();
    return documento ? this.datas.faltas(listarDatas(documento)) : [];
  });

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
    this.edicaoPendente.set(null);
    this.entradasInvalidas.limparTudo();
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.exigenciasRetiradasAntes.set([]);
    this.base.set(base);
    this.exigenciasInternas.set(ALTERACOES_DAS_EXIGENCIAS_VAZIAS);
    this.faseDasExigenciasNovas.set('');
    this.documentoInterno.set(base.documento);
    this.reservas.set(reservasDaBase(base));
    this.datas.redefinir(listarDatas(base.documento));
  }
  trocarBase(
    novaBase: VersaoBaseDaRetificacao,
    faseAberta?: (chave: string) => boolean,
  ): ResultadoDaTrocaDeBase {
    const troca = this.prepararTroca(novaBase, faseAberta);
    this.concluirTrocaDeBase(troca.edicoes.aplicar, troca.alteracoes);
    return troca.resultado;
  }
  private prepararTroca(
    novaBase: VersaoBaseDaRetificacao,
    faseAberta?: (chave: string) => boolean,
  ) {
    const alteracoes = this.alteracoes();
    const datas = this.compararDatasDaNovaBase(novaBase, alteracoes);
    const edicoes = this.prepararEdicoes(novaBase);
    const inclusoesEmConflito = this.registrarInclusoes(novaBase, faseAberta, edicoes.conflitos);
    return {
      edicoes,
      alteracoes,
      resultado: { datas, inclusoesEmConflito, ...edicoes.identificador },
    };
  }
  private registrarInclusoes(
    base: VersaoBaseDaRetificacao,
    faseAberta: ((chave: string) => boolean) | undefined,
    conflitos: readonly InclusaoEmConflito[],
  ): InclusaoEmConflito[] {
    const documento = this.documento();
    const inclusoes = this.reaplicarInclusoes(base, faseAberta).concat(conflitos);
    if (inclusoes.length) this.edicaoPendente.set(documento);
    return inclusoes;
  }
  private concluirTrocaDeBase(
    aplicar: (documento: DocumentoDaConfiguracao) => DocumentoDaConfiguracao,
    alteracoes: readonly DataAlterada[],
  ): void {
    this.documentoInterno.update((documento) => documento && aplicar(documento));
    this.reaplicarDatas(alteracoes);
    this.sincronizarTela();
  }
  private compararDatasDaNovaBase(
    base: VersaoBaseDaRetificacao,
    alteracoes: readonly DataAlterada[],
  ) {
    const documento = this.documento();
    const incompletas = documento ? this.datas.incompletas(listarDatas(documento)) : [];
    return compararDatas(this.base(), alteracoes, incompletas, listarDatas(base.documento));
  }
  private prepararEdicoes(novaBase: VersaoBaseDaRetificacao) {
    const base = this.base()?.documento;
    const editado = this.documentoInterno();
    const bancas = reaplicarEdicoesDeBancasERecursos(base, novaBase.documento, editado);
    const conferencia = reaplicarEdicoesDaConferencia(base, novaBase.documento, editado);
    return {
      identificador: identificadorSubstituido(base, novaBase.documento, editado),
      conflitos: [...bancas.conflitos, ...conferencia.conflitos],
      aplicar: (documento: DocumentoDaConfiguracao) =>
        reaplicarIdentificador(conferencia.aplicar(bancas.aplicar(documento)), base, editado),
    };
  }

  private reaplicarInclusoes(
    novaBase: VersaoBaseDaRetificacao,
    faseAberta?: (chave: string) => boolean,
  ): readonly InclusaoEmConflito[] {
    const base = this.base();
    const interno = this.documentoInterno();
    const resultado =
      base && interno
        ? reaplicarInclusoes(base.documento, novaBase.documento, interno, faseAberta)
        : null;
    this.adotarBase(novaBase, resultado?.documento ?? novaBase.documento);
    return resultado?.conflitos ?? [];
  }

  private adotarBase(base: VersaoBaseDaRetificacao, documento: DocumentoDaConfiguracao): void {
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.exigenciasRetiradasAntes.set([]);
    this.base.set(base);
    this.documentoInterno.set(documento);
    this.atualizarBaseDasReservas(base);
  }

  private reaplicarDatas(alteracoes: readonly DataAlterada[]): void {
    const documento = this.documentoInterno();
    if (!documento) return;
    const partes = listarDatas(documento);
    for (const alteracao of alteracoes) this.reaplicarData(alteracao, partes);
  }

  private sincronizarTela(): void {
    const documento = this.documento();
    if (documento) this.datas.acompanhar(listarDatas(documento));
  }

  private atualizarBaseDasReservas(base: VersaoBaseDaRetificacao): void {
    this.reservas.update((atuais) => ({
      original: base.documento,
      criadas: atuais?.criadas ?? [],
    }));
  }

  private reaplicarData(alteracao: DataAlterada, partes: readonly DatasDaParte[]): void {
    const parte = encontrarParte(alteracao, partes);
    if (!parte || valoresIguais(alteracao.depois, parte[alteracao.campo])) return;
    const valor = alteracao.depois ? campoDoInstante(alteracao.depois) : '';
    this.aplicarSemSincronizar(editarData(parte, alteracao.campo, valor, parte));
  }

  alterarExigencias(alterar: (atuais: AlteracoesDasExigencias) => AlteracoesDasExigencias): void {
    if (this.base()) this.exigenciasInternas.update(alterar);
  }

  /** Aplica uma edição pura ao documento; sem base aberta, não há o que editar. */
  aplicar(edicao: EdicaoDoDocumento): void {
    this.aplicarSemSincronizar(edicao);
    const documento = this.documento();
    if (documento) this.datas.acompanhar(listarDatas(documento));
  }

  aplicarCarga(documento: DocumentoDaConfiguracao): void {
    const atual = this.documento();
    if (!atual || !this.base()) return;
    this.aplicar((interno) => documentoComCarga(interno, atual, documento));
  }

  private editarData(parte: DatasDaParte, campo: DataAlterada['campo'], texto: string): void {
    const base = this.base();
    const original = base && encontrarParte(parte, listarDatas(base.documento));
    this.aplicar(editarData(parte, campo, texto, original ?? parte));
  }

  private aplicarSemSincronizar(edicao: EdicaoDoDocumento): void {
    if (this.base() === null) return;
    this.documentoInterno.update((atual) => (atual === null ? atual : edicao(atual)));
    const editado = this.documento();
    if (editado !== null)
      this.reservas.update((atuais) => atuais && reservasComAsChavesDe(atuais, editado));
  }

  /** Volta o documento à base; a base e o ETag continuam os mesmos. */
  descartar(): void {
    this.edicaoPendente.set(null);
    this.entradasInvalidas.limparTudo();
    const base = this.base();
    if (base === null) return;
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.documentoInterno.set(base.documento);
    this.exigenciasInternas.set(ALTERACOES_DAS_EXIGENCIAS_VAZIAS);
    this.faseDasExigenciasNovas.set('');
    this.reservas.set(reservasDaBase(base));
    this.datas.redefinir(listarDatas(base.documento));
  }

  /** Esquece base e documento, quando a página passa a outro processo. */
  fechar(): void {
    this.edicaoPendente.set(null);
    this.entradasInvalidas.limparTudo();
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.exigenciasRetiradasAntes.set([]);
    this.base.set(null);
    this.documentoInterno.set(null);
    this.exigenciasInternas.set(ALTERACOES_DAS_EXIGENCIAS_VAZIAS);
    this.faseDasExigenciasNovas.set('');
    this.reservas.set(null);
    this.datas.redefinir([]);
  }

  incluirDeNovo(inclusao: InclusaoEmConflito): boolean {
    const pendente = this.edicaoPendente();
    const atual = this.documentoInterno();
    if (!pendente || !atual) return false;
    const recuperado = recuperarInclusao(atual, pendente, inclusao);
    if (!recuperado) return false;
    this.aplicar(() => recuperado);
    return true;
  }

  confirmarVersaoAtual(): void {
    this.edicaoPendente.set(null);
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
