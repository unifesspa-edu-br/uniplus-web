import { FALHA_DA_CONVERSAO } from './textos-das-exigencias';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { ProcessoSeletivoStore } from '../../wizard/processo-seletivo.store';
import { rascunhoInicial } from '../../wizard/rascunho-inicial';
import { hidratarDraft } from '../../wizard/shared/hidratacao';
import { CATALOGOS_DO_CRONOGRAMA } from '../../wizard/passos/cronograma/catalogos/catalogos-do-cronograma';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeDados } from '../../wizard/passos/cronograma/catalogos/catalogo-de-dados.service';
import { CatalogoDeFases } from '../../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { recarregarAsQueFalharam } from '../../wizard/passos/cronograma/catalogos/recarregar-as-que-falharam';
import { SituacaoDosCatalogosDoCronograma } from '../../wizard/passos/cronograma/catalogos/situacao-dos-catalogos-do-cronograma.service';
import { FormularioDoCronograma } from '../../wizard/passos/cronograma/servicos/formulario-do-cronograma.service';
import { ReleituraDosIdentificadores } from '../../wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';
import { UnidadesResponsaveisDasFases } from '../../wizard/passos/cronograma/servicos/unidades-responsaveis-das-fases.service';
import { RecusasDoServidorNasFases } from '../../wizard/passos/cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { RecusasDaPublicacaoNoCronograma } from '../../wizard/passos/cronograma/servicos/recusas-da-publicacao-no-cronograma.service';
import { FaseEmEdicao } from '../../wizard/passos/fase/fase-em-edicao';
import { DocumentosDaFaseComponent } from '../../wizard/passos/fase/documentos/documentos-da-fase.component';
import { ExigenciasDaFaseStore } from '../../wizard/passos/fase/documentos/exigencias-da-fase.store';
import { GatilhoDasExigenciasStore } from '../../wizard/passos/fase/documentos/gatilho-das-exigencias.store';
import { InclusaoNaRetificacao } from '../../wizard/passos/fase/documentos/inclusao-na-retificacao';
import {
  EnvioDaExigenciaNaFase,
  EXIGENCIAS_JA_PUBLICADAS,
} from '../../wizard/passos/fase/documentos/envio-da-exigencia.service';
import { fornecerExigenciasJaPublicadas } from './exigencias-ja-publicadas';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { faseEmConsulta, mensagemDaFaseEmConsulta } from '../consulta-da-fase';
import { ConversaoDasExigenciasNovas } from './conversao-das-exigencias-novas.service';
import { substituirNovasExigencias } from './alteracoes-das-exigencias';
import { RecusasDaPublicacao } from '../../wizard/shared/recusas/recusas-da-publicacao.service';
import { NumeracaoDasRespostasRecusadas } from '../../wizard/shared/recusas/numeracao-das-respostas-recusadas';
import { fasesDaRetificacao } from '../fases-da-retificacao';
import { faseRecemAcrescentada } from '../../wizard/passos/cronograma/cronograma-form';
import type { FaseDoCronograma } from '../../wizard/processo-seletivo.models';

@Component({
  selector: 'sel-exigencias-novas-da-retificacao',
  imports: [DocumentosDaFaseComponent, FalhaDeLeituraComponent, IndicadorDaLeituraDirective],
  providers: [
    ProcessoSeletivoStore,
    ...CATALOGOS_DO_CRONOGRAMA.filter((catalogo) => catalogo !== CatalogoDeDocumentos),
    ReleituraDosIdentificadores,
    UnidadesResponsaveisDasFases,
    RecusasDoServidorNasFases,
    FormularioDoCronograma,
    FaseEmEdicao,
    ExigenciasDaFaseStore,
    EnvioDaExigenciaNaFase,
    GatilhoDasExigenciasStore,
    RecusasDaPublicacao,
    NumeracaoDasRespostasRecusadas,
    RecusasDaPublicacaoNoCronograma,
    { provide: InclusaoNaRetificacao, useValue: true },
    { provide: EXIGENCIAS_JA_PUBLICADAS, useFactory: fornecerExigenciasJaPublicadas },
  ],
  templateUrl: './exigencias-novas-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExigenciasNovasDaRetificacaoComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly leitura = inject(LeituraDaVersaoVigente);
  private readonly conversao = inject(ConversaoDasExigenciasNovas);
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly situacao = inject(SituacaoDosCatalogosDoCronograma);
  /** Os cadastros que a inclusão de documentos usa: a falha de outro não a impede. */
  private readonly cadastros = [
    inject(CatalogoDeFases),
    inject(CatalogoDeDocumentos),
    inject(CatalogoDeDados),
    inject(CatalogoDasConsequenciasDeIndeferimento),
  ];
  protected readonly carregando = computed(() =>
    this.cadastros.some((cadastro) => cadastro.carregando()),
  );
  protected readonly falha = computed(
    () => this.cadastros.find((cadastro) => cadastro.erro() !== null)?.erro() ?? null,
  );
  protected readonly leituraDosCadastros = acompanharLeitura({
    falha: this.falha,
    pendente: this.carregando,
    recarregar: () => recarregarAsQueFalharam(this.cadastros),
    destino: () => document.getElementById('exigencias-da-retificacao-titulo'),
  });
  protected readonly fase = inject(FaseEmEdicao);
  private readonly fasesDoDocumento = computed(() => this.edicao.documento()?.cronograma?.fases);
  protected readonly fasesNoSeletor = computed(() => {
    const fases = fasesDaRetificacao(this.edicao.base()?.documento, this.edicao.documento());
    return fases.map((item) => ({
      tipoFaseId:
        this.fase.fasesNoSeletor().find((fase) => fase.codigo === item.tipoFaseCodigo)
          ?.tipoFaseId ?? item.chave,
      nome: item.tipoFaseNome?.trim() || FASE_SEM_NOME_INFORMADO,
    }));
  });
  protected readonly chaveDaFase = computed(() => {
    const codigo = this.fase.faseDoRascunho()?.codigo;
    return (
      fasesDaRetificacao(this.edicao.base()?.documento, this.edicao.documento()).find(
        (fase) => fase.tipoFaseCodigo === codigo,
      )?.chave ?? ''
    );
  });
  protected readonly somenteConsulta = computed(() =>
    faseEmConsulta(this.leitura, this.chaveDaFase(), this.edicao.base()?.documento),
  );
  protected readonly mensagemDaConsulta = computed(() =>
    mensagemDaFaseEmConsulta(this.leitura, this.chaveDaFase()),
  );
  protected readonly mensagemDaFalha = FALHA_DA_CONVERSAO;
  protected readonly erro = this.conversao.falhou;

  constructor() {
    const estado = this.leitura.estado();
    if (estado.estado === 'aberta') {
      this.store.draft.set({
        ...hidratarDraft(rascunhoInicial(), estado.processo),
        documentos: this.edicao.alteracoesDasExigencias().novas.rascunho,
      });
    }
    this.fase.faseAberta.set(this.edicao.faseDasExigenciasNovas());
    this.situacao.carregar();
    this.acompanharFases();
    this.acompanharDocumentos();
  }

  private acompanharFases(): void {
    effect(() => {
      this.fasesDoDocumento();
      const fases = fasesDaRetificacao(
        this.edicao.base()?.documento,
        untracked(() => this.edicao.documento()),
      );
      untracked(() => this.atualizarFases(fases));
    });
  }

  private atualizarFases(fases: ReturnType<typeof fasesDaRetificacao>): void {
    this.store.draft.update((draft) => ({
      ...draft,
      cronograma: {
        ...draft.cronograma,
        fases: fases.map((item, indice) => faseParaOEditor(item, indice, draft.cronograma.fases)),
      },
    }));
  }

  private acompanharDocumentos(): void {
    effect(() => {
      const documentos = this.store.draft().documentos;
      untracked(() => this.guardarRascunho(documentos));
    });
  }

  private guardarRascunho(
    documentos: ReturnType<ProcessoSeletivoStore['draft']>['documentos'],
  ): void {
    if (this.fase.faseAberta() && this.somenteConsulta()) {
      this.restaurarRascunho(documentos);
      return;
    }
    this.registrarRascunho(documentos);
  }

  private registrarRascunho(
    documentos: ReturnType<ProcessoSeletivoStore['draft']>['documentos'],
  ): void {
    this.edicao.alterarExigencias((atuais) => {
      if (atuais.novas.rascunho === documentos) return atuais;
      const vazias = documentos.regrasDeComprovacao.length ? {} : { exigencias: [], regras: [] };
      return substituirNovasExigencias(atuais, {
        ...atuais.novas,
        rascunho: documentos,
        ...vazias,
      });
    });
  }

  private restaurarRascunho(
    documentos: ReturnType<ProcessoSeletivoStore['draft']>['documentos'],
  ): void {
    const guardados = this.edicao.alteracoesDasExigencias().novas.rascunho;
    if (documentos !== guardados)
      this.store.draft.update((atual) => ({ ...atual, documentos: guardados }));
  }

  protected escolherFase(evento: Event): void {
    const seletor = evento.target as HTMLSelectElement;
    this.fase.faseAberta.set(seletor.value);
    this.edicao.faseDasExigenciasNovas.set(seletor.value);
  }
}

function faseParaOEditor(
  item: ReturnType<typeof fasesDaRetificacao>[number],
  indice: number,
  fases: readonly FaseDoCronograma[],
): FaseDoCronograma {
  const codigo = item.tipoFaseCodigo ?? item.chave;
  const existente = fases.find((fase) => fase.codigo === codigo);
  const fase = existente ?? faseVazia(item.chave, codigo, indice);
  return { ...fase, ordem: indice + 1 };
}

function faseVazia(chave: string, codigo: string, indice: number): FaseDoCronograma {
  return faseRecemAcrescentada({
    tipoFaseId: chave,
    codigo,
    ordem: indice + 1,
    unidadeResponsavelId: null,
  });
}
import { FASE_SEM_NOME_INFORMADO } from '../nome-da-fase';
