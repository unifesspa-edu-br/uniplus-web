import { DOCUMENT } from '@angular/common';
import {
  Injectable,
  Injector,
  type Signal,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import {
  type FormularioDoCandidatoComponent,
  PermissaoDeEdicao,
} from '@uniplus/shared-inscricao/formulario';
import { conteudoIgualSemOrdemDeChaves as conteudoIgual } from '@uniplus/shared-utils';

import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { PedidosDoFormulario } from './pedidos-do-formulario';
import {
  type RestricaoDaConvocacao,
  edicaoPermitida,
  restricaoDaConvocacao,
} from './permissao-da-convocacao';
import type { RascunhoNaTela } from './rascunho-na-tela';

const FORMULARIO_LIBERADO = 'Agora você pode mudar todo o formulário.';

/** Onde o foco esteve por último na página. */
interface Foco {
  readonly elemento: Element;
  /** O campo, grupo ou documento a que o elemento pertence, se pertence a algum. */
  readonly campo: string | undefined;
}

/**
 * O que a API deixa mudar no formulário aberto, e o que a tela faz quando isso muda com a página
 * aberta. Provida pela página.
 */
@Injectable()
export class RestricaoNaTela {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly pedidos = inject(PedidosDoFormulario);
  private readonly gravacao = inject(GravacaoDaConvocacao);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private foco: Foco | null = null;

  /** Nula quando tudo se edita; indefinida enquanto o formulário não foi lido. */
  private readonly restricao = computed<RestricaoDaConvocacao | null | undefined>(
    () => {
      const resumo = this.leitura.carregada()?.resumo;
      return resumo && restricaoDaConvocacao(resumo);
    },
    { equal: conteudoIgual },
  );
  /** Com o envio livre, ela nada restringe: só destaca o que se pediu para corrigir. */
  readonly permissao = computed(() => {
    const restricao = this.restricao();
    if (restricao) return new PermissaoDeEdicao(new Set(restricao.itens), restricao.motivo);
    const pedidos = restricao === null ? this.pedidos.emAberto() : [];
    return pedidos.length > 0 ? new PermissaoDeEdicao(new Set(pedidos), null) : null;
  });
  readonly soOsPedidos = computed(() => this.restricao()?.caso === 'so-os-pedidos');
  readonly envioNaoAceito = computed(() => this.restricao()?.caso === 'envio-nao-aceito');
  /**
   * O que mudou fora do pedido foi desfeito quando a restrição chegou. Deixa de valer com outra
   * restrição ou com um envio aceito.
   */
  readonly desfez = linkedSignal({
    source: () => [this.restricao(), this.gravacao.enviosAceitos()],
    computation: () => false,
  });
  /** O motivo da restrição ou, quando ela deixa de existir com a página aberta, que acabou. */
  readonly anuncio = linkedSignal<RestricaoDaConvocacao | null | undefined, string | null>({
    source: this.restricao,
    computation: (atual, anterior) => {
      if (atual) return atual.motivo;
      return atual === null && anterior?.source ? FORMULARIO_LIBERADO : null;
    },
  });

  lembrarFoco({ target }: FocusEvent): void {
    const elemento = target as Element;
    const campo = elemento.closest<HTMLElement>('[data-campo]')?.dataset['campo'];
    this.foco = { elemento, campo };
  }

  /** Chamar ao construir a página. */
  acompanhar(
    rascunho: Signal<RascunhoNaTela | null>,
    naTela: Signal<FormularioDoCandidatoComponent | undefined>,
  ): void {
    afterRenderEffect(() => {
      this.restricao();
      untracked(() => this.aplicar(rascunho(), naTela()));
    });
  }

  private aplicar(
    rascunho: RascunhoNaTela | null,
    formulario: FormularioDoCandidatoComponent | undefined,
  ): void {
    if (!formulario) return;
    if (rascunho && this.desfazerForaDoPedido(rascunho)) this.voltarASecao(formulario);
    else this.reporFoco(formulario);
  }

  /** Com o envio não aceito, o que foi digitado fica na tela para consulta. */
  private desfazerForaDoPedido({ edicao }: RascunhoNaTela): boolean {
    const permissao = this.permissao();
    if (!permissao || !this.soOsPedidos()) return false;
    const permitida = edicaoPermitida(edicao, permissao);
    if (conteudoIgual(permitida, edicao)) return false;
    this.leitura.recomecarPeloGravado(permitida);
    this.desfez.set(true);
    return true;
  }

  /** O formulário que recomeça volta à primeira seção. */
  private voltarASecao(formulario: FormularioDoCandidatoComponent): void {
    const secao = formulario.navegacao.indice();
    const voltar = (): void => {
      formulario.navegacao.escolher(secao);
      afterNextRender(() => this.reporFoco(formulario), { injector: this.injector });
    };
    afterNextRender(voltar, { injector: this.injector });
  }

  /** O que passa a ser só para leitura troca de elemento ou é desabilitado, e o foco se perde. */
  private reporFoco({ navegacao }: FormularioDoCandidatoComponent): void {
    const { foco } = this;
    if (!foco || !this.perdeu(foco.elemento)) return;
    if (foco.campo) navegacao.irAoCampo(foco.campo);
    if (this.perdeu(foco.elemento)) navegacao.irPara(navegacao.indice());
  }

  /** Nem todo navegador tira o foco do controle que acabou de ser desabilitado. */
  private perdeu(elemento: Element): boolean {
    const semUso = !elemento.isConnected || elemento.matches(':disabled');
    const ativo = this.document.activeElement;
    return semUso && (ativo === this.document.body || ativo === elemento);
  }
}
