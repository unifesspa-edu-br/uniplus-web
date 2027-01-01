import { FALHA_DA_CONVERSAO } from './textos-das-exigencias';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { modalidadesOferecidas } from '../../wizard/modalidades-do-processo';
import { hidratarDraft } from '../../wizard/shared/hidratacao';
import { rascunhoInicial } from '../../wizard/rascunho-inicial';
import { documentosDe } from '../../wizard/shared/exigencias/consulta-das-exigencias';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { VersoesAnteriores } from './versoes-anteriores.service';
import {
  exigenciasNovasNoDocumento,
  type DadosDasNovasExigencias,
} from './exigencias-novas-no-documento';
import { substituirNovasExigencias } from './alteracoes-das-exigencias';
import { reservasComAsChavesDe } from '../../wizard/documento/chaves-tomadas';
import { fasesDaRetificacao } from '../fases-da-retificacao';

@Injectable()
export class ConversaoDasExigenciasNovas {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly leitura = inject(LeituraDaVersaoVigente);
  private readonly versoes = inject(VersoesAnteriores);
  private readonly catalogo = inject(CatalogoDeDocumentos);
  private readonly resultado = signal<{
    base: NonNullable<ReturnType<RetificacaoEmEdicao['base']>>;
    rascunho: ReturnType<RetificacaoEmEdicao['alteracoesDasExigencias']>['novas']['rascunho'];
    fases: unknown;
  } | null>(null);
  readonly falhou = computed(
    () => this.temExigencias() && this.catalogoPronto() && !this.tiposEncontrados(),
  );
  readonly faltas = computed(() => {
    if (!this.temExigencias()) return [];
    if (this.versoes.estado().estado === 'falha') return [FALTA_DAS_VERSOES];
    if (this.catalogo.erro()) return [FALTA_DOS_CADASTROS];
    if (this.falhou()) return [FALTA_DA_CONVERSAO];
    return this.preparacaoPendente() ? [FALTA_DA_PREPARACAO] : [];
  });

  private preparacaoPendente(): boolean {
    const resultado = this.resultado();
    return (
      !this.catalogoPronto() ||
      this.versoes.estado().estado !== 'lido' ||
      resultado?.base !== this.edicao.base() ||
      resultado.fases !== this.fasesDoDocumento() ||
      resultado.rascunho !== this.rascunho()
    );
  }

  constructor() {
    effect(() => this.acompanharLeitura());
    effect(() => this.acompanharConversao());
  }

  private readonly rascunho = computed(() => this.edicao.alteracoesDasExigencias().novas.rascunho);
  private readonly fasesDoDocumento = computed(() => this.edicao.documento()?.cronograma?.fases);
  private temExigencias(): boolean {
    return documentosDe(this.rascunho().regrasDeComprovacao).length > 0;
  }
  private catalogoPronto(): boolean {
    return !this.catalogo.carregando() && !this.catalogo.erro();
  }
  private tiposEncontrados(): boolean {
    const tipos = this.catalogo.tiposDocumento();
    return documentosDe(this.rascunho().regrasDeComprovacao)
      .map((documento) => documento.tipoDocumentoId)
      .every((id) => tipos.some((tipo) => tipo.id === id));
  }
  private acompanharLeitura(): void {
    const base = this.edicao.base();
    const alteracoes = this.edicao.alteracoesDasExigencias();
    const estado = this.versoes.estado();
    if (!base || (!this.temExigencias() && !alteracoes.restauracoes.length)) return;
    if (this.temExigencias()) untracked(() => this.catalogo.carregar());
    if (estado.estado === 'naoLido') untracked(() => void this.versoes.ler());
  }
  private acompanharConversao(): void {
    const base = this.edicao.base();
    const rascunho = this.rascunho();
    const leitura = this.leitura.estado();
    const anteriores = this.versoes.estado();
    this.fasesDoDocumento();
    if (!base || leitura.estado !== 'aberta' || anteriores.estado !== 'lido') return;
    if (!this.prontaParaConverter()) return;
    this.registrarConversao(base, rascunho, this.dados(base.documento, leitura.processo));
  }

  private prontaParaConverter(): boolean {
    return this.temExigencias() && this.catalogoPronto() && this.tiposEncontrados();
  }

  private dados(
    base: DadosDasNovasExigencias['base'],
    processo: DadosDasNovasExigencias['processo'],
  ): DadosDasNovasExigencias {
    return {
      base: this.baseComFases(base),
      processo,
      tiposDeDocumento: this.catalogo.tiposDocumento(),
      chavesDeVersoesAnteriores: this.versoes.retiradasAntes().chavesDeVersoesAnteriores,
      modalidadesOfertadas: modalidadesDoProcesso(processo),
      anteriores: untracked(() => this.edicao.alteracoesDasExigencias().novas),
      reservas: untracked(() => this.edicao.reservas()) ?? undefined,
    };
  }

  private baseComFases(base: DadosDasNovasExigencias['base']): DadosDasNovasExigencias['base'] {
    const fases = fasesDaRetificacao(
      base,
      untracked(() => this.edicao.documento()),
    );
    return { ...base, cronograma: { ...base.cronograma, fases } };
  }

  private registrarConversao(
    base: NonNullable<ReturnType<RetificacaoEmEdicao['base']>>,
    rascunho: ReturnType<RetificacaoEmEdicao['alteracoesDasExigencias']>['novas']['rascunho'],
    dados: DadosDasNovasExigencias,
  ): void {
    const novas = exigenciasNovasNoDocumento(rascunho, dados);
    untracked(() => {
      this.edicao.alterarExigencias((atuais) => substituirNovasExigencias(atuais, novas));
      const documento = { ...dados.base, documentosExigidos: { exigencias: novas.exigencias } };
      this.edicao.reservas.update((atuais) => atuais && reservasComAsChavesDe(atuais, documento));
    });
    this.resultado.set({ base, rascunho, fases: this.fasesDoDocumento() });
  }
}

function modalidadesDoProcesso(processo: DadosDasNovasExigencias['processo']): readonly string[] {
  return modalidadesOferecidas(hidratarDraft(rascunhoInicial(), processo).vagas).codigos;
}

const FALTA_DA_CONVERSAO = {
  campo: 'documentosIncluidos',
  mensagem: FALHA_DA_CONVERSAO,
  mostraAntesDoEnvio: true,
};
const FALTA_DA_PREPARACAO = {
  campo: 'documentosIncluidos',
  mensagem: 'Os documentos incluídos ainda estão sendo preparados. Aguarde antes de enviar.',
  mostraAntesDoEnvio: true,
};

const FALTA_DAS_VERSOES = {
  campo: 'documentosIncluidos',
  mensagem:
    'A leitura das versões anteriores falhou. Abra “Alterar documentos exigidos” e use “Tentar de novo”.',
  mostraAntesDoEnvio: true,
};
const FALTA_DOS_CADASTROS = {
  campo: 'documentosIncluidos',
  mensagem:
    'A leitura dos cadastros falhou. Abra “Alterar documentos exigidos” e use “Tentar novamente”.',
  mostraAntesDoEnvio: true,
};
