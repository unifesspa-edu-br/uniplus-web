import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiResult, ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ListasDeConferenciaApi,
  type ListaDeConferenciaView,
} from '@uniplus/shared-data/configuracao';
import type { FraseDaOperacao, ItemDaConfirmacao } from '../../shared/confirmacao-de-remocao';
import { MOTIVO_DA_ATUALIZACAO_DA_LISTA, aguardarRecarga } from '../../shared/foco';
import { ListasDeConferenciaStore } from './listas-de-conferencia.store';

/** O que a mudança da lista deixa como está, dito antes de gravar. */
export const NAO_ALTERA_PROCESSOS = 'A mudança não altera os processos que já usam esta lista.';
/** O que a edição pede para o texto novo valer. */
export const AVISO_DA_EDICAO = `${NAO_ALTERA_PROCESSOS} Para usar o texto novo, a unidade escolhe a lista de novo.`;

/** Lista com item condicional ainda não pode ser escolhida para uma análise. */
export function temItemComCondicao({ itens }: ListaDeConferenciaView): boolean {
  return itens.some((item) => item.condicoes?.length);
}

function efeitoDe({ lista, ativar }: Mudanca): string {
  if (!ativar) return 'A lista deixa de poder ser escolhida.';
  return temItemComCondicao(lista)
    ? 'A lista volta a ficar ativa, mas, por ter item com condição, ainda não pode ser escolhida para uma análise.'
    : 'A lista volta a poder ser escolhida.';
}

interface Mudanca {
  readonly lista: ListaDeConferenciaView;
  readonly ativar: boolean;
}

/** A desativação e a reativação de uma lista, cada uma depois da confirmação. */
@Injectable()
export class SituacaoDasListas {
  private readonly api = inject(ListasDeConferenciaApi);
  private readonly store = inject(ListasDeConferenciaStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mudanca = signal<Mudanca | null>(null);
  private readonly enviando = signal(false);
  private readonly resultado = signal('');
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );

  readonly confirmando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly mudando = this.enviando.asReadonly();
  /** Inclui a releitura: a lista só volta a aceitar ação quando reflete o que foi gravado. */
  readonly gravando = computed(() => this.enviando() || this.recarga.aguardando());
  /** Depois de uma recusa, confirmar de novo espera a lista relida. */
  readonly motivoDaEspera = computed(() =>
    !this.enviando() && this.recarga.aguardando() ? MOTIVO_DA_ATUALIZACAO_DA_LISTA : null,
  );
  readonly ativando = computed(() => this.mudanca()?.ativar === true);
  readonly titulo = computed(() =>
    this.ativando() ? 'Reativar lista de conferência?' : 'Desativar lista de conferência?',
  );
  readonly frase = computed<FraseDaOperacao>(() =>
    this.ativando() ? 'Aguarde a reativação terminar.' : 'Aguarde a desativação terminar.',
  );
  readonly item = computed<ItemDaConfirmacao | null>(() => {
    const pendente = this.mudanca();
    if (pendente === null) return null;
    const verbo = pendente.ativar ? 'reativar' : 'desativar';
    const { nome, codigo } = pendente.lista;
    return { abertura: `Você está prestes a ${verbo} a lista`, nome, codigo };
  });
  readonly mensagem = computed(() => {
    const pendente = this.mudanca();
    return pendente === null ? '' : `${efeitoDe(pendente)} ${NAO_ALTERA_PROCESSOS}`;
  });
  /** Dentro do diálogo: a recusa. */
  readonly anuncioDaConfirmacao = computed(() => {
    const pendente = this.mudanca();
    const erro = this.erro();
    if (pendente === null || erro === null) return '';
    return `Não foi possível alterar a lista ${pendente.lista.codigo}. ${erro}`;
  });
  /** Na página: a mudança concluída, quando o diálogo já fechou. */
  readonly anuncio = computed(() => (this.confirmando() ? '' : this.resultado()));

  pedir(lista: ListaDeConferenciaView): void {
    if (this.gravando()) return;
    this.resultado.set('');
    this.erro.set(null);
    this.mudanca.set({ lista, ativar: !lista.ativo });
    this.confirmando.set(true);
  }

  aoMudarConfirmacao(aberta: boolean): void {
    if (!aberta && !this.enviando()) this.confirmando.set(false);
  }

  confirmar(): void {
    const pendente = this.mudanca();
    if (pendente === null || this.gravando()) return;
    this.erro.set(null);
    this.enviando.set(true);
    const { id } = pendente.lista;
    const escrita = pendente.ativar ? this.api.ativar(id) : this.api.desativar(id);
    escrita
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluir(pendente, resultado));
  }

  /** A lista é relida também depois da falha: sem resposta, é ela que mostra se a mudança valeu. */
  private concluir(pendente: Mudanca, resultado: ApiResult<void>): void {
    this.enviando.set(false);
    this.recarga.iniciar();
    this.store.recarregar();
    if (resultado.ok) this.avisarMudanca(pendente);
    else this.recusar(resultado.problem);
  }

  private avisarMudanca({ lista, ativar }: Mudanca): void {
    const feito = ativar ? 'reativada' : 'desativada';
    this.resultado.set(`Lista ${lista.codigo} ${feito}.`);
    this.notifications.success(`Lista ${feito}`, lista.codigo);
    this.confirmando.set(false);
  }

  private recusar(problem: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problem).title;
    this.erro.set(titulo);
    if (problem.status >= 500) this.notifications.errorFromProblem(problem, { title: titulo });
  }
}
