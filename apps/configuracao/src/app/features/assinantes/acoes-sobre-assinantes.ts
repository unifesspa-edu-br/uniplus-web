import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiResult, ProblemI18nService, textoDaRecusaOuTitulo } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import type { ItemDaConfirmacao } from '../../shared/confirmacao-de-remocao';
import { AssinantesStore } from './assinantes.store';
import { AcaoComConfirmacao, CONFIRMACOES } from './confirmacoes-das-acoes';
import { desfechoIncerto } from './desfecho-da-escrita';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';

const RESULTADO_NAO_CONFIRMADO =
  'Não foi possível confirmar se a ação foi feita. Confira a lista antes de repetir.';

interface Pedido {
  readonly acao: AcaoComConfirmacao;
  readonly assinante: AssinanteDto;
}

/** As ações sobre um cadastro existente, sempre sobre a versão lida na lista. */
@Injectable()
export class AcoesSobreAssinantes {
  private readonly api = inject(AssinantesApi);
  private readonly store = inject(AssinantesStore);
  private readonly escrita = inject(EscritaDosAssinantes);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  private readonly pedido = signal<Pedido | null>(null);
  readonly confirmando = signal(false);
  readonly confirmacao = computed(() => CONFIRMACOES[this.pedido()?.acao ?? 'desativar']);
  readonly itemDaConfirmacao = computed<ItemDaConfirmacao | null>(() => {
    const nome = this.pedido()?.assinante.nome;
    return nome === undefined ? null : { abertura: this.confirmacao().abertura, nome };
  });

  constructor() {
    // A confirmação aberta numa unidade não vale em outra.
    effect(() => {
      this.store.unidadeId();
      untracked(() => this.confirmando.set(false));
    });
  }

  reenviarConvite(assinante: AssinanteDto): void {
    const unidadeId = this.store.unidadeId();
    if (unidadeId === null) return;
    const envio = this.api.reenviarConvite(unidadeId, assinante.id, assinante.versaoDoCadastro);
    this.escrita.executar(envio, (result) => this.concluir(result, 'Convite reenviado.'));
  }

  pedirConfirmacao(acao: AcaoComConfirmacao, assinante: AssinanteDto): void {
    if (this.escrita.gravando()) return;
    this.pedido.set({ acao, assinante });
    this.confirmando.set(true);
  }

  confirmar(): void {
    const unidadeId = this.store.unidadeId();
    const pedido = this.pedido();
    if (unidadeId === null || pedido === null) return;
    const { operacao, feito } = CONFIRMACOES[pedido.acao];
    const { id, versaoDoCadastro } = pedido.assinante;
    const envio = operacao(this.api, unidadeId, id, versaoDoCadastro);
    this.escrita.executar(envio, (result) => {
      this.confirmando.set(false);
      this.concluir(result, feito);
    });
  }

  /** Toda resposta relê a lista: recusa, versão antiga ou falha deixam a tela desatualizada. */
  concluir(result: ApiResult<unknown>, feito: string): void {
    if (result.ok) {
      this.notifications.success(this.escrita.aviso(feito));
      this.escrita.relerLista(feito);
      return;
    }
    const aviso = this.avisoDaRecusa(result);
    this.notifications.warning(this.escrita.aviso(aviso));
    this.escrita.relerLista(aviso);
  }

  private avisoDaRecusa({ problem }: Extract<ApiResult<unknown>, { ok: false }>): string {
    if (desfechoIncerto(problem)) return RESULTADO_NAO_CONFIRMADO;
    return textoDaRecusaOuTitulo(problem, this.problemI18n.resolve(problem).title);
  }
}
