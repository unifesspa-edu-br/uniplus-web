import {
  ElementRef,
  Injectable,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { destinoDaRecusa } from './bancas/destino-do-campo-da-banca';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  eRecusaLocalDaConferencia,
  focarPrimeiraRecusa,
  focarRecusaDeFormulario,
} from './foco-da-primeira-recusa';

@Injectable()
export class FocoDaRetificacao {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injetor = inject(Injector);
  private readonly publicacao = inject(PublicacaoDaRetificacao);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly preliminares = inject(LeituraDosPreliminaresAbertos);
  readonly cicloPendente = signal(false);
  acompanharPreliminares(): void {
    effect(() => {
      if (this.cicloPendente() && this.preliminares.conferida())
        queueMicrotask(() => this.focarListaPendente());
    });
  }
  readonly focoDeBancaTradicional = computed(() => {
    if (this.edicao.arquivoCompleto()) return false;
    const primeira = this.publicacao.recusas().find((item) => item.ordem === 0);
    if (!primeira || destinoDaRecusa(primeira.campo) === 'tipo') return false;
    if (primeira.campo.includes('/itensDeConferencia/')) return false;
    return (
      [...this.publicacao.recusasDasBancas().values()].some(
        (recusas) => recusas[0]?.ordem === primeira.ordem,
      ) &&
      !this.publicacao.recusasDasBancasRetiradas().some((recusa) => recusa.ordem === primeira.ordem)
    );
  });

  focarListaPendente(): void {
    if (!this.cicloPendente()) return;
    const lista = this.host.nativeElement.querySelector<HTMLElement>('#retificacao-ciclos-novos');
    if (lista) {
      this.cicloPendente.set(false);
      lista.focus();
    }
  }
  focarAposARecusa(recusaSoDaLista: boolean): void {
    const estado = this.publicacao.envio.estado();
    const problema = 'problema' in estado ? estado.problema : null;
    if (focarRecusaDeFormulario(problema, this.publicacao.recusasDeFormulario())) return;
    const primeira = this.host.nativeElement.querySelector('[data-ordem-da-recusa="0"]');
    if (!primeira && this.focarCampoDaPrimeiraRecusa(eRecusaLocalDaConferencia(problema))) return;
    if (!primeira || !focarPrimeiraRecusa(this.host.nativeElement))
      this.focarRecusa(recusaSoDaLista);
  }
  private focarCampoDaPrimeiraRecusa(recusaLocal: boolean): boolean {
    const recusa = this.publicacao.recusas()[0];
    const dados = recusa && this.publicacao.dadosDoCampo(recusa.campo);
    const campo = dados && this.host.nativeElement.querySelector<HTMLElement>(`#${dados.id}`);
    if (!campo || (!recusaLocal && !campo.matches('input, select, textarea'))) return false;
    campo.focus();
    return document.activeElement === campo;
  }
  private focarRecusa(recusaSoDaLista: boolean): void {
    if (recusaSoDaLista && !this.cicloPendente()) return;
    if (recusaSoDaLista) this.focarListaPendente();
    if (!recusaSoDaLista || this.cicloPendente())
      this.host.nativeElement.querySelector<HTMLElement>('#resumo-da-falha')?.focus();
  }
  focarEntradaInvalida(focarBanca: (id: string) => void): boolean {
    const entrada = this.edicao.entradasInvalidas.primeira();
    if (!entrada) return false;
    const campo = this.host.nativeElement.ownerDocument.getElementById(entrada.id);
    if (campo && !campo.closest('[hidden]')) campo.focus();
    else if (/^retificacao-(fase|etapa)-\d+-(inicio|fim)$/.test(entrada.id))
      afterNextRender(
        () => this.host.nativeElement.ownerDocument.getElementById(entrada.id)?.focus(),
        {
          injector: this.injetor,
        },
      );
    else focarBanca(entrada.id);
    return true;
  }
}
