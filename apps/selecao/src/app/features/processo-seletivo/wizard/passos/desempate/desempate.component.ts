import { ChangeDetectionStrategy, Component, computed, inject, Injector } from '@angular/core';
import { FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';

import { CriterioDesempateConfigurado, ValidacaoDoPasso } from '../../processo-seletivo.models';
import { dadosColetadosPelaInscricao } from '../formulario/dados-coletados-da-inscricao';
import { conteudoDaInscricao } from '../formulario/formularios-do-rascunho';
import { fasesQueColetamInscricao } from '../../shared/descricao-da-fase';
import { CatalogoDeFases } from '../cronograma/catalogos/catalogo-de-fases.service';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { focarAposRenderizar } from '../../shared/foco-apos-renderizar';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import {
  ID_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS,
  TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS,
} from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import { AreasDoDesempate } from './areas-do-desempate.service';
import { EdicaoDosCriterios } from './edicao-dos-criterios.service';
import { DadosDoDesempate } from './dados-do-desempate.service';
import { GravacaoDoDesempate } from './gravacao-do-desempate.service';
import { PASSO_FORMULARIO } from '../../processo-seletivo.data';
import { CriterioDeDesempateComponent } from './criterio-de-desempate.component';
import { textoDoCriterio } from '../classificacao/confirmacao-da-classificacao';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { desempateIdosoSemApuracao, desempateSemDataDeNascimento } from './desempate-por-idade';
import { desempateUsaAreas, desempateTemShapeConhecido } from './desempate-para-comando';
import { mensagensDoDesempate } from './validacao-do-desempate';

/**
 * Critérios de desempate (`PUT …/criterios-desempate`), na ordem em que serão
 * avaliados. A ordem é a posição na lista — reescrita a cada mover/remover —
 * e não um vocabulário institucional fixo: `CRITERIOS_DESEMPATE` com ids de 1
 * a 7 saiu inteiro, porque nenhum campo dele coincide com o contrato.
 */
@Component({
  selector: 'sel-step-desempate',
  standalone: true,
  templateUrl: './desempate.component.html',
  imports: [CriterioDeDesempateComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    AreasDoDesempate,
    EdicaoDosCriterios,
    DadosDoDesempate,
    GravacaoDoDesempate,
    provePassoDoWizard(DesempatePassoComponent),
  ],
})
export class DesempatePassoComponent {
  protected readonly paradaDaEdicao = paradaDaEdicaoDoPasso();
  protected readonly idDoCarregamento = ID_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS;
  protected readonly textoDoCarregamento = TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS;
  readonly store = inject(ProcessoSeletivoStore);
  readonly catalogos = inject(CatalogosDeClassificacao);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  protected readonly areas = inject(AreasDoDesempate);
  protected readonly dados = inject(DadosDoDesempate);
  protected readonly gravacao = inject(GravacaoDoDesempate);

  private readonly injector = inject(Injector);

  constructor() {
    this.catalogos.desempate.carregar();
    this.dados.carregar();
  }

  protected readonly edicao = inject(EdicaoDosCriterios);
  readonly criterios = this.edicao.criterios;

  /**
   * "Reler o processo" do aviso de releitura. Quando ela decide e o aviso sai, o foco vai ao
   * primeiro critério por área; se ela falha, o aviso fica e a falha é anunciada.
   */
  async relerProcesso(): Promise<void> {
    const resultado = await this.areas.relerProcesso();
    if (resultado === 'ainda-por-reler') {
      this.edicao.anunciar(
        this.areas.mensagemDaFalha() ?? 'O quadro ainda não foi confirmado pela releitura.',
      );
    } else if (resultado === 'lida') {
      this.focarNoPrimeiroCriterioPorArea();
    }
  }

  private focarNoPrimeiroCriterioPorArea(): void {
    const indice = this.criterios().findIndex((criterio) => this.usaAreas(criterio));
    // Sem critério por área — a regra pode ter sido trocada enquanto a leitura corria —, o destino
    // é o botão de acrescentar critério, que está sempre na tela.
    focarAposRenderizar(
      this.injector,
      ...(indice < 0 ? [] : [`desemp-area-nova-${indice}`, `desemp-regra-${indice}`]),
      'desempate-acrescentar',
    );
  }

  /**
   * Com inscrição feita no sistema o desempate é obrigatório; com resultado importado a lista já
   * vem classificada e o passo não o exige (a API aceita critérios, mas não os cobra).
   */
  readonly desempateObrigatorio = computed(
    () =>
      this.store.draft().identificacao.origemCandidatos ===
      OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
  );

  /** Só diz que o desempate não é obrigatório quando a origem já foi escolhida como importação. */
  readonly desempateDispensado = computed(
    () =>
      this.store.draft().identificacao.origemCandidatos ===
      OrigemCandidatosCodigo.IMPORTACAO_EXTERNA,
  );

  /** O conteúdo do formulário em que o candidato se inscreve. */
  private readonly conteudoDaInscricao = computed(() => {
    const draft = this.store.draft();
    const fases = fasesQueColetamInscricao(
      draft.cronograma.fases,
      this.catalogoDeFases.fasePorId(),
    );
    return conteudoDaInscricao(draft.formulario, fases);
  });

  /**
   * O desempate por maior idade sem a data de nascimento no formulário. Em consulta não há o que
   * corrigir, e o aviso só ofereceria uma ação a um processo que não aceita edição.
   */
  readonly semDataDeNascimento = computed(
    () =>
      !this.store.emConsulta() &&
      desempateSemDataDeNascimento(
        this.criterios(),
        dadosColetadosPelaInscricao(this.conteudoDaInscricao()),
      ),
  );

  /** O desempate por idoso sem a apuração da idade no formulário. */
  readonly idosoSemApuracao = computed(
    () =>
      !this.store.emConsulta() &&
      desempateIdosoSemApuracao(this.criterios(), this.store.draft().formulario.referenciaTemporal),
  );

  irParaFormulario(): void {
    this.store.goTo(PASSO_FORMULARIO);
  }

  readonly etapasReferenciaveis = computed(() =>
    this.store.draft().cronograma.etapas.filter((etapa) => etapa.id !== null),
  );

  /** Quantas regras do catálogo esta tela ainda não sabe configurar. */
  readonly regrasSemSuporte = computed(
    () =>
      this.catalogos
        .criteriosDesempate()
        .filter((regra) => !desempateTemShapeConhecido(regra.codigo)).length,
  );

  private usaAreas(criterio: CriterioDesempateConfigurado): boolean {
    return desempateUsaAreas(criterio.regraCodigo);
  }

  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }

  confirmacaoDeGravacao(): ConfirmacaoDeGravacao | null {
    if (!this.validar().valid) return null;

    const criterios = this.criterios();
    if (criterios.length === 0) {
      return {
        titulo: 'Confirmar a ausência de critérios de desempate',
        aviso: 'Nenhum critério de desempate será declarado para este processo.',
        rotuloDeConfirmar: 'Confirmar sem critérios',
        itens: [{ rotulo: 'Critérios de desempate', valor: 'Nenhum' }],
      };
    }

    return this.confirmacaoDosCriterios(criterios);
  }

  private confirmacaoDosCriterios(
    criterios: readonly CriterioDesempateConfigurado[],
  ): ConfirmacaoDeGravacao {
    const adia = this.areas.adiaAGravacao();
    return {
      titulo: 'Confirmar os critérios de desempate',
      aviso: adia
        ? 'A ordem exibida é a ordem em que os critérios serão avaliados. Eles serão gravados junto com a classificação, ao avançar dos passos Fórmula e precisão ou Eliminação.'
        : 'A ordem exibida é a ordem em que os critérios serão avaliados.',
      rotuloDeConfirmar: adia ? 'Confirmar critérios' : 'Gravar critérios',
      itens: criterios.map((criterio, indice) => this.itemDoCriterio(criterio, indice)),
    };
  }

  private itemDoCriterio(criterio: CriterioDesempateConfigurado, indice: number) {
    return {
      rotulo: `${indice + 1}º critério`,
      valor: textoDoCriterio(criterio, (codigo) => this.areas.rotuloDaArea(codigo)),
    };
  }

  /** Validação declarativa — acionada pela page ao clicar em "Próximo". */
  validar(): ValidacaoDoPasso {
    const messages = mensagensDoDesempate({
      criterios: this.criterios(),
      obrigatorio: this.desempateObrigatorio(),
      etapas: this.etapasReferenciaveis(),
      dados: this.dados.porCodigo(),
      situacaoDoQuadro: this.areas.situacaoDoQuadro(),
      rotuloDaArea: (codigo) => this.areas.rotuloDaArea(codigo),
    });
    return messages.length ? { valid: false, messages } : { valid: true };
  }

  /**
   * Grava a coleção inteira, na ordem em que está na tela. Com critério por área e sem o
   * quadro gravado, só marca a gravação como pendente: quem grava a classificação grava os
   * critérios em seguida (`gravarAposAClassificacao`).
   */
  async persistir(): Promise<ValidacaoDoPasso> {
    const conferencia = this.validar();
    if (!conferencia.valid) return conferencia;
    if (this.store.processoSeletivoId() !== null && this.areas.adiaAGravacao()) {
      this.store.classificacao.desempatePendenteDeGravacao.set(true);
      return { valid: true };
    }
    return this.gravar();
  }

  /** Grava os critérios que ficaram para depois da classificação, se ficaram. */
  async gravarAposAClassificacao(): Promise<ValidacaoDoPasso> {
    if (!this.store.classificacao.desempatePendenteDeGravacao()) return { valid: true };
    const conferencia = this.validar();
    return conferencia.valid ? this.gravar() : conferencia;
  }

  private gravar(): Promise<ValidacaoDoPasso> {
    return this.gravacao.gravar(this.criterios(), (codigo) => this.areas.rotuloDaArea(codigo));
  }
}
