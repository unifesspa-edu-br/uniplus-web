import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { RELOGIO } from '@uniplus/shared-core/relogio';
import type { EnvioDasRespostas } from '@uniplus/shared-inscricao/formulario';
import { deslocarDia, diaNoFuso, instanteDaHoraDeParede } from '@uniplus/shared-utils';

import type { FormularioCarregado } from './formularios-da-inscricao';

/** O que o acompanhamento do dia precisa saber da leitura dos formulários que a página faz. */
export interface CargaDosFormularios {
  readonly formularios: Signal<readonly Pick<FormularioCarregado, 'formulario'>[]>;
  /**
   * O que chegou na última carga, com referência nova a cada uma, ou `null` antes da primeira. Não
   * serve um booleano: ele não mudaria de uma carga para a outra, e o dia não recomeçaria.
   */
  readonly carregada: Signal<object | null>;
}

/**
 * O dia contra o qual a tela confere os limites de data das respostas: o dia de agora, no fuso que o
 * formulário publica. Só muda quando o dia do envio vira, para as regras não se reavaliarem a cada tique
 * do relógio; o servidor confere de novo com o instante real de cada gravação. Cada
 * página declara a sua subclasse e diz de qual leitura vêm os formulários.
 */
export abstract class AcompanhamentoDoDia {
  private readonly relogio = inject(RELOGIO);
  private readonly documento = inject(DOCUMENT);

  private readonly instante = signal(this.relogio());
  private viradaDoDia: ReturnType<typeof setTimeout> | null = null;

  /** O envio que a tela supõe para os limites de data, ou `null` enquanto o formulário não chegou. */
  readonly envio = computed<EnvioDasRespostas | null>(() => {
    const fuso = this.fusoDoEnvio();
    return fuso ? { instante: this.instante().toISOString(), fuso } : null;
  });

  constructor(private readonly carga: CargaDosFormularios) {
    this.conferirAoVoltarAAba();
    this.recomecarACadaCarga();
  }

  /** O fuso é do processo: o primeiro formulário que o publica vale para a inscrição. */
  private fusoDoEnvio(): string | null {
    const publicados = this.carga
      .formularios()
      .map((f) => f.formulario.formulario.pressupostos.fusoDoEnvio);
    return publicados.find((fuso) => fuso) ?? null;
  }

  private conferirAoVoltarAAba(): void {
    const conferirODia = (): void => this.acompanhar();
    const janela = this.documento.defaultView;
    this.documento.addEventListener('visibilitychange', conferirODia);
    janela?.addEventListener('focus', conferirODia);
    inject(DestroyRef).onDestroy(() => {
      this.documento.removeEventListener('visibilitychange', conferirODia);
      janela?.removeEventListener('focus', conferirODia);
      this.cancelarAViradaDoDia();
    });
  }

  private recomecarACadaCarga(): void {
    effect(() => {
      this.carga.carregada();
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
    const fuso = this.fusoDoEnvio();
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
