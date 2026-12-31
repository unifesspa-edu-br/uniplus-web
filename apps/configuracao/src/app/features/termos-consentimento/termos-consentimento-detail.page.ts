import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  acompanharLeitura,
  AlertComponent,
  DialogComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { ConfirmacaoDeRemocaoComponent } from '../../shared/confirmacao-de-remocao';
import { detectarFimDaOperacao, focoEstaLivre } from '../../shared/foco';
import { devolverFocoDaAcao } from './devolver-foco-da-acao';
import { EdicaoDosTermosConsentimento } from './edicao-dos-termos-consentimento';
import { TermoConsentimentoDetalheComponent } from './termo-consentimento-detalhe.component';
import { TermoConsentimentoFormularioComponent } from './termo-consentimento-formulario.component';
import { TermoConsentimentoStore } from './termo-consentimento.store';
import { tituloDoAvisoDoEnvio } from '@uniplus/shared-core/http';

const ID_DO_TITULO = 'cfg-termo-consentimento-titulo';

const ALERTA_DE_LEITURA_DEFASADA = {
  titulo: 'Os dados na tela podem estar desatualizados',
  texto: 'O termo foi alterado por outra pessoa. Recarregue os dados antes de continuar.',
};

@Component({
  selector: 'cfg-termos-consentimento-detail-page',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    TermoConsentimentoFormularioComponent,
    TermoConsentimentoDetalheComponent,
    ConfirmacaoDeRemocaoComponent,
    RouterLink,
    AlertComponent,
    DialogComponent,
    SpinnerComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './termos-consentimento-detail.page.html',
  providers: [TermoConsentimentoStore, EdicaoDosTermosConsentimento],
})
export class TermosConsentimentoDetailPage {
  protected readonly store = inject(TermoConsentimentoStore);
  protected readonly edicao = inject(EdicaoDosTermosConsentimento);
  protected readonly idDoTitulo = ID_DO_TITULO;
  protected readonly modoEdicao = computed(() => this.store.id() !== null);
  protected readonly titulo = computed(
    () => this.store.termo()?.nome ?? (this.modoEdicao() ? 'Termo de consentimento' : 'Novo termo'),
  );
  protected readonly mensagemDaRemocao = computed(
    () => `Remover o termo ${this.store.termo()?.nome ?? ''}? Essa ação não pode ser desfeita.`,
  );

  protected readonly alertaDaAcao = computed(() => {
    const erro = this.edicao.acaoErro();
    if (erro && !this.edicao.confirmRemoverAberto()) {
      return {
        titulo: tituloDoAvisoDoEnvio(erro, 'Não foi possível concluir a ação'),
        texto: erro,
      };
    }
    return this.edicao.leituraDefasada() ? ALERTA_DE_LEITURA_DEFASADA : null;
  });

  private readonly tituloPagina = viewChild<ElementRef<HTMLHeadingElement>>('tituloPagina');
  /** O descarte do rascunho alterado já foi confirmado no diálogo: a recarga em curso não pergunta de novo. */
  private descarteConfirmado = false;
  protected readonly leitura = acompanharLeitura({
    falha: this.store.erro,
    pendente: this.store.carregando,
    recarregar: () => this.recarregar(),
    destino: () => this.tituloPagina()?.nativeElement,
    recusada: this.store.naoEncontrado,
  });

  private readonly injector = inject(Injector);

  constructor() {
    afterNextRender(() => this.tituloPagina()?.nativeElement.focus());
    this.levarFocoAoTituloAoFimDaCarga();
    devolverFocoDaAcao({
      processando: this.edicao.processando,
      acao: this.edicao.acaoEmAndamento,
      idDoTitulo: ID_DO_TITULO,
    });
  }

  protected recarregarConfirmado(): void {
    this.descarteConfirmado = true;
    try {
      this.leitura.tentar();
    } finally {
      this.descarteConfirmado = false;
    }
  }

  /** Com alterações não salvas, `recarregarTermo` abre a confirmação e devolve `false`: nada é lido. */
  private recarregar(): boolean {
    return this.descarteConfirmado
      ? this.edicao.recarregarConfirmado()
      : this.edicao.recarregarTermo();
  }

  /**
   * A carga sai da tela junto com o alerta e o botão que a pediu, e o foco cai no `body`: ao fim
   * dela, volta ao título, se ninguém o levou a outro lugar.
   */
  private levarFocoAoTituloAoFimDaCarga(): void {
    const cargaTerminou = detectarFimDaOperacao(this.store.carregando);
    effect(() => {
      if (!cargaTerminou()) return;
      afterNextRender(
        () => {
          if (focoEstaLivre()) this.tituloPagina()?.nativeElement.focus();
        },
        { injector: this.injector },
      );
    });
  }
}
