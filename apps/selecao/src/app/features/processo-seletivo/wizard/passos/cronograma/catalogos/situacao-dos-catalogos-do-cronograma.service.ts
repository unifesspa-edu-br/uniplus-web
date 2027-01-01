import { Injectable, computed, inject } from '@angular/core';
import { VOCABULARIO_DE_TIPOS_DE_DECISAO } from '@uniplus/shared-data/configuracao';
import { SUBCLASSIFICACOES_DOS_MOTIVOS } from '@uniplus/shared-data/selecao';
import { acompanharLeitura, destinoAcessivel } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { tituloDoPasso } from '../../../shared/titulo-do-passo';

import { CatalogoDosFormatosPermitidos } from './catalogo-dos-formatos-permitidos.service';
import { CatalogoDasConsequenciasDeIndeferimento } from './catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from './catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeAtos } from './catalogo-de-atos.service';
import { CatalogoDeBancas } from './catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from './catalogo-de-documentos.service';
import { CatalogoDeFases } from './catalogo-de-fases.service';
import { CatalogoDeDados } from './catalogo-de-dados.service';
import { CatalogoDeMotivos } from './catalogo-de-motivos.service';
import { CatalogoDeRegras } from './catalogo-de-regras.service';
import { CatalogoDeTiposDeEtapa } from './catalogo-de-tipos-de-etapa.service';
import { CatalogoDeUnidadesDoCadastro } from './catalogo-de-unidades-do-cadastro.service';
import { recarregarAsQueFalharam } from './recarregar-as-que-falharam';

/**
 * O estado conjunto dos catálogos que o cronograma e a configuração de cada fase exigem para
 * oferecer qualquer escolha: uma tela com um catálogo faltando ofereceria menos do que existe, e
 * o operador não teria como saber. Ou vêm todos, ou a tela mostra a falha e a nova tentativa.
 *
 * As unidades e os motivos de decisão ficam de fora do estado conjunto — a falta das unidades só
 * tira a escolha da unidade de cada fase, e a dos motivos só tira a escolha dos motivos —, mas são
 * carregados junto. Vive na página do wizard, e não num passo, porque a linha do tempo e a
 * superfície por fase leem os mesmos catálogos.
 */
@Injectable()
export class SituacaoDosCatalogosDoCronograma {
  private readonly exigidos = [
    inject(CatalogoDeFases),
    inject(CatalogoDeBancas),
    inject(CatalogoDeTiposDeEtapa),
    inject(CatalogoDeAtos),
    inject(CatalogoDeDocumentos),
    inject(CatalogoDeDados),
    inject(CatalogoDeRegras),
  ];
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly consequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  private readonly opcoesDoRecurso = inject(CatalogoDasOpcoesDoRecurso);
  private readonly tiposDeDecisao = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  private readonly unidades = inject(CatalogoDeUnidadesDoCadastro);
  private readonly motivos = inject(CatalogoDeMotivos);
  private readonly subclassificacoes = inject(SUBCLASSIFICACOES_DOS_MOTIVOS);
  private readonly formatos = inject(CatalogoDosFormatosPermitidos);

  private readonly exigidosNestaTela = computed(() =>
    this.store.emConsulta()
      ? this.exigidos
      : [
          ...this.exigidos,
          this.consequencias,
          ...this.opcoesDoRecurso.leituras,
          this.tiposDeDecisao,
        ],
  );

  readonly carregando = computed(() =>
    this.exigidosNestaTela().some((catalogo) => catalogo.carregando()),
  );
  readonly erro = computed(
    () =>
      this.exigidosNestaTela()
        .find((catalogo) => catalogo.erro() !== null)
        ?.erro() ?? null,
  );

  /**
   * A falha dos catálogos com a nova tentativa, uma só para o Cronograma e a Fase, que leem os
   * mesmos catálogos. O foco volta ao subtítulo do Cronograma.
   */
  readonly leitura = acompanharLeitura({
    falha: this.erro,
    pendente: this.carregando,
    recarregar: () => this.tentarNovamente(),
    destino: () => document.getElementById('sel-cronograma-subtitulo'),
  });

  /**
   * A falha das unidades com a nova tentativa, um aviso só para a tela inteira, e não um por fase.
   * O foco vai ao primeiro campo de unidade da tela ou, sem ele, à nova fase e, por fim, ao título
   * do passo.
   */
  readonly leituraDasUnidades = acompanharLeitura({
    falha: this.unidades.erro,
    pendente: this.unidades.carregando,
    recarregar: () => this.unidades.recarregar(),
    destino: () =>
      destinoAcessivel(
        document.querySelector<HTMLElement>('select[id^="cr-unidade-"]'),
        document.getElementById('cr-nova-fase'),
        tituloDoPasso(),
      ),
  });

  /**
   * A falha dos motivos de decisão com a nova tentativa, um aviso só para a tela inteira. O foco
   * vai ao título da primeira seção de motivos da tela ou, sem ela, ao título do passo.
   */
  readonly leituraDosMotivos = acompanharLeitura({
    falha: this.motivos.erro,
    pendente: this.motivos.carregando,
    recarregar: () => this.motivos.recarregar(),
    destino: () =>
      destinoAcessivel(
        document.querySelector<HTMLElement>(
          'sel-motivos-da-fase-ou-etapa .form-section__title[tabindex="-1"]',
        ),
        tituloDoPasso(),
      ),
  });

  /**
   * A falha das subclassificações dos motivos, que podem falhar sozinhas: só os nomes delas faltam.
   * A lista vazia que chegou bem não é falha aqui. O foco volta ao subtítulo do Cronograma.
   */
  readonly leituraDasSubclassificacoes = acompanharLeitura({
    falha: computed(() => this.subclassificacoesRecusadas()[0]?.erro() ?? null),
    pendente: computed(() =>
      this.subclassificacoes.vocabularios.some((vocabulario) => vocabulario.carregando()),
    ),
    recarregar: () =>
      this.subclassificacoesRecusadas().forEach((vocabulario) => vocabulario.recarregar()),
    destino: () => document.getElementById('sel-cronograma-subtitulo'),
  });

  carregar(): void {
    this.formatos.carregar();
    this.unidades.carregar();
    this.motivos.carregar();
    this.subclassificacoes.carregar();
    this.exigidos.forEach((catalogo) => catalogo.carregar());
    if (!this.store.emConsulta()) this.carregarDaEdicao();
  }

  /**
   * Pede de novo só os catálogos exigidos e as subclassificações dos motivos que mostram erro,
   * inclusive a lista que chegou vazia.
   */
  tentarNovamente(): void {
    recarregarAsQueFalharam([...this.exigidosNestaTela(), ...this.subclassificacoes.vocabularios]);
  }

  private subclassificacoesRecusadas() {
    return this.subclassificacoes.vocabularios.filter((vocabulario) => vocabulario.recusada());
  }

  private carregarDaEdicao(): void {
    this.consequencias.carregar();
    this.opcoesDoRecurso.carregar();
    this.tiposDeDecisao.carregar();
  }
}
