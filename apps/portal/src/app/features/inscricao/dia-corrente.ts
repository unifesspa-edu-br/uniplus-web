import { DOCUMENT } from '@angular/common';
import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import type { EnvioDasRespostas } from '@uniplus/shared-inscricao/formulario';
import { deslocarDia, diaNoFuso, instanteDaHoraDeParede } from '@uniplus/shared-utils';

export interface FontesDoDiaCorrente {
  /** O fuso que o formulário publica; nulo enquanto ele não chegou. */
  readonly fuso: () => string | null;
  /** O que muda a cada carga do formulário: o dia recomeça do instante de agora. */
  readonly carga: () => unknown;
}

/**
 * O dia de agora no fuso do formulário, contra o qual a tela confere os limites de data das respostas.
 * Só muda quando o dia vira, para as regras não se reavaliarem a cada tique do relógio; o servidor confere
 * de novo com o instante real de cada envio. Criar em contexto de injeção.
 */
export class DiaCorrente {
  private readonly relogio = inject(RELOGIO);
  private readonly documento = inject(DOCUMENT);

  private readonly instante = signal(this.relogio());
  private viradaDoDia: ReturnType<typeof setTimeout> | null = null;

  /** O envio que a tela supõe para os limites de data, ou `null` enquanto o formulário não chegou. */
  readonly envio = computed<EnvioDasRespostas | null>(() => {
    const fuso = this.fontes.fuso();
    return fuso ? { instante: this.instante().toISOString(), fuso } : null;
  });

  constructor(private readonly fontes: FontesDoDiaCorrente) {
    this.conferirAoVoltarAAba();
    this.recomecarACadaCarga();
  }

  private conferirAoVoltarAAba(): void {
    const conferirODia = (): void => this.acompanhar();
    const aba = this.documento.defaultView;
    this.documento.addEventListener('visibilitychange', conferirODia);
    aba?.addEventListener('focus', conferirODia);
    inject(DestroyRef).onDestroy(() => {
      this.documento.removeEventListener('visibilitychange', conferirODia);
      aba?.removeEventListener('focus', conferirODia);
      this.cancelarAViradaDoDia();
    });
  }

  private recomecarACadaCarga(): void {
    effect(() => {
      this.fontes.carga();
      untracked(() => {
        this.instante.set(this.relogio());
        this.acompanhar();
      });
    });
  }

  /**
   * Mantém o dia do envio em dia: troca o instante quando o dia virou no fuso do envio e agenda a
   * próxima virada. A aba em segundo plano pode atrasar o timer, então a volta dela também confere.
   */
  private acompanhar(): void {
    const fuso = this.fontes.fuso();
    if (!fuso) return;
    const agora = this.relogio();
    if (diaNoFuso(agora, fuso) !== diaNoFuso(this.instante(), fuso)) this.instante.set(agora);
    this.agendarAViradaDoDia(agora, fuso);
  }

  private agendarAViradaDoDia(agora: Date, fuso: string): void {
    this.cancelarAViradaDoDia();
    const amanha = deslocarDia(diaNoFuso(agora, fuso), 0, 1);
    if (amanha === null) return;
    const [ano, mes, dia] = amanha.split('-').map(Number);
    const meiaNoite = instanteDaHoraDeParede(
      { ano, mes, dia, hora: 0, minuto: 0, segundo: 0 },
      fuso,
    );
    this.viradaDoDia = setTimeout(
      () => this.acompanhar(),
      Math.max(0, meiaNoite.getTime() - agora.getTime()),
    );
  }

  private cancelarAViradaDoDia(): void {
    if (this.viradaDoDia !== null) clearTimeout(this.viradaDoDia);
    this.viradaDoDia = null;
  }
}
