import { FALHA_DA_CONVERSAO } from './textos-das-exigencias';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { ProcessoSeletivoStore } from '../../wizard/processo-seletivo.store';
import { rascunhoInicial } from '../../wizard/rascunho-inicial';
import { hidratarDraft } from '../../wizard/shared/hidratacao';
import { CATALOGOS_DO_CRONOGRAMA } from '../../wizard/passos/cronograma/catalogos/catalogos-do-cronograma';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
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
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { faseEmConsulta, mensagemDaFaseEmConsulta } from '../consulta-da-fase';
import { ConversaoDasExigenciasNovas } from './conversao-das-exigencias-novas.service';
import { substituirNovasExigencias } from './alteracoes-das-exigencias';
import { RecusasDaPublicacao } from '../../wizard/shared/recusas/recusas-da-publicacao.service';
import { NumeracaoDasRespostasRecusadas } from '../../wizard/shared/recusas/numeracao-das-respostas-recusadas';

@Component({
  selector: 'sel-exigencias-novas-da-retificacao',
  imports: [DocumentosDaFaseComponent],
  providers: [
    ProcessoSeletivoStore,
    ...CATALOGOS_DO_CRONOGRAMA.filter((catalogo) => catalogo !== CatalogoDeDocumentos),
    ReleituraDosIdentificadores,
    UnidadesResponsaveisDasFases,
    RecusasDoServidorNasFases,
    FormularioDoCronograma,
    FaseEmEdicao,
    ExigenciasDaFaseStore,
    GatilhoDasExigenciasStore,
    RecusasDaPublicacao,
    NumeracaoDasRespostasRecusadas,
    RecusasDaPublicacaoNoCronograma,
    { provide: InclusaoNaRetificacao, useValue: true },
  ],
  templateUrl: './exigencias-novas-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExigenciasNovasDaRetificacaoComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly leitura = inject(LeituraDaVersaoVigente);
  private readonly conversao = inject(ConversaoDasExigenciasNovas);
  private readonly store = inject(ProcessoSeletivoStore);
  protected readonly situacao = inject(SituacaoDosCatalogosDoCronograma);
  protected readonly fase = inject(FaseEmEdicao);
  protected readonly chaveDaFase = computed(() => {
    const codigo = this.fase.faseDoRascunho()?.codigo;
    return (
      this.edicao.documento()?.cronograma?.fases?.find((fase) => fase.tipoFaseCodigo === codigo)
        ?.chave ?? ''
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
    this.acompanharDocumentos();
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
