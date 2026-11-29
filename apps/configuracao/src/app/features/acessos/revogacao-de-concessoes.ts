import {
  ElementRef,
  Injectable,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import {
  ChaveDeSubstituicao,
  comChave,
  type ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  type CausasDistribuidas,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ConcessoesApi, type ConcessaoDto } from '@uniplus/shared-data/autorizacao';
import { aguardarRecarga } from '../../shared/foco';
import { descartarRecusasDoServidor, marcarCausasNoControle } from '../../shared/formulario';
import { mensagemDasDemaisCausas } from './falha-de-servidor';
import { FALHA_INESPERADA } from './mensagens-de-acesso';
import { LIMITE_DO_MOTIVO } from './motivo-dialog.component';
import { ConcessoesStore } from './concessoes.store';

/** Recusas que mostram que a lista está desatualizada: a concessão já não está como a tela a exibe. */
const CODIGOS_DE_LISTA_DESATUALIZADA: ReadonlySet<string> = new Set([
  'uniplus.autorizacao.concessao.ja_revogada',
  'uniplus.autorizacao.concessao.nao_encontrada',
]);

interface CorpoDaRevogacao {
  readonly motivo: string;
  readonly confirmacaoEmail: string;
}

/** Revogação de concessões e suas recusas. */
@Injectable()
export class RevogacaoDeConcessoes {
  private readonly store = inject(ConcessoesStore);
  private readonly api = inject(ConcessoesApi);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly chave = new ChaveDeSubstituicao();
  readonly email = new FormControl('', { nonNullable: true });
  readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(LIMITE_DO_MOTIVO)],
  });
  readonly tentou = signal(false);
  readonly revogando = signal(false);
  readonly enviando = signal(false);
  private readonly recarga = aguardarRecarga(
    this.store.carregando,
    computed(() => this.store.mensagemDeErro() !== null),
  );
  /** Inclui a espera pela recarga: o foco só volta à lista quando ela reflete a revogação. */
  readonly gravando = computed(() => this.enviando() || this.recarga.aguardando());
  readonly erroDaRevogacao = signal<string | null>(null);
  readonly concessaoARevogar = signal<ConcessaoDto | null>(null);
  pedirRevogacao(concessao: ConcessaoDto): void {
    this.email.reset('');
    this.motivo.reset('');
    this.tentou.set(false);
    this.concessaoARevogar.set(concessao);
    this.erroDaRevogacao.set(null);
    this.revogando.set(true);
  }

  confirmar(): void {
    this.tentou.set(true);
    descartarRecusasDoServidor(this.motivo);
    descartarRecusasDoServidor(this.email);
    const motivo = this.motivo.value.trim();
    const email = this.email.value.trim();
    if (!motivo || this.motivo.invalid || !email) {
      if (!motivo) this.motivo.setErrors({ required: true });
      this.focarErro();
      return;
    }
    void this.revogar(motivo, email);
  }

  async revogar(motivo: string, confirmacaoEmail: string): Promise<void> {
    const concessao = this.concessaoARevogar();
    if (concessao === null || this.enviando()) return;
    this.enviando.set(true);
    this.erroDaRevogacao.set(null);
    try {
      const { resultado } = await this.enviarRevogacao(concessao.id, { motivo, confirmacaoEmail });
      if (resultado.ok) this.concluirRevogacao();
      else this.mostrarRecusa(resultado.problem);
    } catch {
      this.erroDaRevogacao.set(FALHA_INESPERADA);
    } finally {
      this.enviando.set(false);
    }
  }

  /** A revogação sob a chave de idempotência do corpo: o reenvio do mesmo corpo repete a chave. */
  private enviarRevogacao(id: string, corpo: CorpoDaRevogacao) {
    return comChave(this.chave, { id, ...corpo }, (contexto) =>
      this.api.revogar(id, corpo, contexto),
    );
  }

  private concluirRevogacao(): void {
    this.revogando.set(false);
    this.notificacoes.success('Concessão revogada');
    this.recarregarLista();
  }

  /** As causas do motivo e do e-mail vão aos campos, e as demais ao alerta do diálogo. */
  private mostrarRecusa(problema: ProblemDetails): void {
    const causas = distribuirCausas(problema.errors, campoDaRevogacao);
    this.erroDaRevogacao.set(
      mensagemDasDemaisCausas(this.problemas, this.notificacoes, problema, causas.gerais),
    );
    if (causas.porCampo.size > 0) this.marcarCampos(causas, problema);
    else if (CODIGOS_DE_LISTA_DESATUALIZADA.has(problema.code)) this.recarregarLista();
  }

  private recarregarLista(): void {
    this.recarga.iniciar();
    this.store.recarregar();
  }

  private marcarCampos(
    causas: CausasDistribuidas<CampoDaRevogacao>,
    problema: ProblemDetails,
  ): void {
    causas.porCampo.forEach((doCampo, nome) => {
      marcarCausasNoControle(nome === 'motivo' ? this.motivo : this.email, doCampo, problema);
    });
    this.tentou.set(true);
    this.focarErro();
  }

  private focarErro(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }
}

/** Os campos do diálogo de revogação, que a revogação e o atendimento da providência usam. */
export type CampoDaRevogacao = 'motivo' | 'confirmacaoEmail';

/** O campo do diálogo de revogação que a causa aponta, sem diferenciar maiúsculas de minúsculas. */
export function campoDaRevogacao(campo: string): CampoDaRevogacao | null {
  const nome = campo.toLowerCase();
  if (nome === 'motivo') return 'motivo';
  return nome === 'confirmacaoemail' ? 'confirmacaoEmail' : null;
}
