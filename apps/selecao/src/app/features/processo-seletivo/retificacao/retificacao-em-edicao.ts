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
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { versoesDiferentes } from '../wizard/shared/comparacao-de-versoes-do-processo';
import { campoDoInstante } from '../wizard/shared/fuso-institucional';
import {
  datasAlteradas,
  editarData,
  encontrarParte,
  listarDatas,
  valoresIguais,
  type DataAlterada,
  type DatasDaParte,
} from './datas-da-retificacao';
import { FormularioDasDatas } from './formulario-das-datas';
import {
  ALTERACOES_DAS_EXIGENCIAS_VAZIAS,
  type AlteracoesDasExigencias,
} from './exigencias/alteracoes-das-exigencias';
import { documentoComAsExigencias } from './exigencias/documento-com-as-exigencias';
import { contextoDosNomes } from './contexto-dos-nomes-da-retificacao';
import { documentoComCarga } from './configuracao-preparada/documento-com-carga';
import { comNomesDasFases, nomesDosTiposDeFase } from './configuracao-preparada/nomes-das-fases';
import { reaplicarInclusoes } from './configuracao-preparada/reaplicacao-das-inclusoes';
import type { InclusaoEmConflito } from './configuracao-preparada/conflitos-com-edicao';
import { recuperarInclusao } from './configuracao-preparada/recuperacao-de-inclusao';
import { compararDatas, prepararEdicoes, prepararTroca } from './troca-de-base-da-retificacao';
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
  readonly preenchimentoDescartado?: boolean;
  readonly identificadorDescartado?: string;
  readonly arquivoDescartado?: boolean;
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
  private readonly catalogoDeFases = inject(CatalogoDeFases, { optional: true });
  readonly revisaoDaEdicao = signal(0);
  readonly faseDasExigenciasNovas = signal('');
  readonly base = signal<VersaoBaseDaRetificacao | null>(null);
  private readonly arquivoEmUso = signal(false);
  /** A configuração em edição é, inteira, a de um arquivo: nada nela muda pela tela. */
  readonly arquivoCompleto = this.arquivoEmUso.asReadonly();
  private readonly documentoInterno = signal<DocumentoDaConfiguracao | null>(null);
  private readonly edicaoPendente = signal<DocumentoDaConfiguracao | null>(null);
  readonly inclusoesPendentes = this.edicaoPendente.asReadonly();
  private readonly exigenciasInternas = signal<AlteracoesDasExigencias>(
    ALTERACOES_DAS_EXIGENCIAS_VAZIAS,
  );
  readonly alteracoesDasExigencias = this.exigenciasInternas.asReadonly();
  readonly documento = computed(() => {
    const documento = this.documentoInterno();
    if (!documento || this.arquivoCompleto()) return documento;
    return documentoComAsExigencias(documento, this.alteracoesDasExigencias());
  });
  private readonly nomesDasFases = computed(() =>
    nomesDosTiposDeFase(this.catalogoDeFases?.fases() ?? [], this.base()?.documento),
  );
  /** A configuração em edição com os nomes que o arquivo não traz. Nunca é a que se envia. */
  readonly documentoParaMostrar = computed(() => {
    const documento = this.documento();
    return documento && this.comNomes(documento);
  });
  private readonly exigenciasRetiradasAntes = signal<readonly DocumentoDaConfiguracaoExigencia[]>(
    [],
  );
  readonly contextoDoNomeDasExigencias = computed(() => {
    const base = this.base()?.documento;
    return contextoDosNomes(base, this.documentoParaMostrar(), this.exigenciasRetiradasAntes());
  });
  comNomes(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
    return this.arquivoCompleto() ? comNomesDasFases(documento, this.nomesDasFases()) : documento;
  }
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
    const documento = this.documentoParaMostrar();
    return base && documento ? datasAlteradas(base.documento, documento) : [];
  });

  /** O documento difere da base ou veio de um arquivo. Edição desfeita volta a `false`. */
  readonly alterada = computed(
    () => this.arquivoCompleto() || this.alteradaAlemDe((publicado) => publicado),
  );

  /** O documento difere da base depois de aplicada a ela a mudança que não conta. */
  alteradaAlemDe(mudanca: EdicaoDoDocumento): boolean {
    const base = this.base();
    return base !== null && versoesDiferentes(this.documento(), mudanca(base.documento));
  }

  /** Começa a edição sobre uma versão lida, descartando o que havia. */
  abrir(base: VersaoBaseDaRetificacao): void {
    this.exigenciasRetiradasAntes.set([]);
    this.base.set(base);
    this.arquivoEmUso.set(false);
    this.recomecarCom(base.documento, base);
  }

  /**
   * Troca a configuração em edição pela de um arquivo, inteira, e descarta o que a pessoa alterou.
   * A base e o `ETag` continuam os mesmos.
   */
  usarArquivoCompleto(documento: DocumentoDaConfiguracao): void {
    const base = this.base();
    if (base === null) return;
    this.arquivoEmUso.set(true);
    this.recomecarCom(documento, base);
  }

  private recomecarCom(documento: DocumentoDaConfiguracao, base: VersaoBaseDaRetificacao): void {
    this.edicaoPendente.set(null);
    this.entradasInvalidas.limparTudo();
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.exigenciasInternas.set(ALTERACOES_DAS_EXIGENCIAS_VAZIAS);
    this.faseDasExigenciasNovas.set('');
    this.documentoInterno.set(documento);
    this.reservas.set(reservasDaBase(base));
    this.datas.redefinir(listarDatas(documento));
  }

  trocarBase(
    novaBase: VersaoBaseDaRetificacao,
    faseAberta?: (chave: string) => boolean,
  ): ResultadoDaTrocaDeBase {
    if (this.arquivoCompleto()) return this.descartarArquivoNaTroca(novaBase);
    const alteracoes = this.alteracoes();
    const datas = this.compararDatasDaNovaBase(novaBase, alteracoes);
    const edicoes = this.edicoesParaNovaBase(novaBase);
    const inclusoesEmConflito = this.registrarInclusoes(novaBase, faseAberta, edicoes.conflitos);
    const resultado = prepararTroca(datas, inclusoesEmConflito, edicoes);
    this.concluirTrocaDeBase(edicoes.aplicar, alteracoes);
    return resultado;
  }
  private descartarArquivoNaTroca(novaBase: VersaoBaseDaRetificacao): ResultadoDaTrocaDeBase {
    this.abrir(novaBase);
    return { datas: [], inclusoesEmConflito: [], arquivoDescartado: true };
  }
  private edicoesParaNovaBase(base: VersaoBaseDaRetificacao) {
    return prepararEdicoes(this.base()?.documento, base.documento, this.documentoInterno());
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
    if (this.base() && !this.arquivoCompleto()) this.exigenciasInternas.update(alterar);
  }

  /** Aplica uma edição pura ao documento, se há base aberta e nenhum arquivo em uso. */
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
    if (this.base() === null || this.arquivoCompleto()) return;
    this.documentoInterno.update((atual) => (atual === null ? atual : edicao(atual)));
    const editado = this.documento();
    if (editado !== null)
      this.reservas.update((atuais) => atuais && reservasComAsChavesDe(atuais, editado));
  }

  /** Volta o documento à base; a base e o ETag continuam os mesmos. */
  descartar(): void {
    const base = this.base();
    if (base === null) return;
    this.arquivoEmUso.set(false);
    this.recomecarCom(base.documento, base);
  }

  /** Esquece base e documento, quando a página passa a outro processo. */
  fechar(): void {
    this.edicaoPendente.set(null);
    this.entradasInvalidas.limparTudo();
    this.revisaoDaEdicao.update((revisao) => revisao + 1);
    this.exigenciasRetiradasAntes.set([]);
    this.base.set(null);
    this.arquivoEmUso.set(false);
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
