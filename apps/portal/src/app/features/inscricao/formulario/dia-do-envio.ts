import { Injectable, inject } from '@angular/core';

import { DiaCorrente } from '../dia-corrente';
import { LeituraDaInscricao } from './leitura-da-inscricao';

/** O dia contra o qual a tela confere os limites de data das respostas da inscrição. Provido pela página. */
@Injectable()
export class DiaDoEnvio {
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly dia = new DiaCorrente({
    fuso: () => this.fusoDoEnvio(),
    carga: this.leitura.carregada,
  });

  readonly envio = this.dia.envio;

  /** O fuso é do processo: o primeiro formulário que o publica vale para a inscrição. */
  private fusoDoEnvio(): string | null {
    const publicados = this.leitura
      .formularios()
      .map((f) => f.formulario.formulario.pressupostos.fusoDoEnvio);
    return publicados.find((fuso) => fuso) ?? null;
  }
}
