import { Injectable, computed, inject, signal } from '@angular/core';
import {
  PreAnaliseDaBancaApi,
  type ComandoDaPreAnalise,
  type ConclusaoDaPreAnaliseDto,
} from '@uniplus/shared-data/selecao';

import { ComandoSobreOCadastro } from './comando-sobre-o-cadastro';

/** A conclusão e a reabertura do cadastro em tela. */
@Injectable()
export class AtosDaPreAnalise {
  private readonly api = inject(PreAnaliseDaBancaApi);
  readonly conclusao = new ComandoSobreOCadastro<ComandoDaPreAnalise<ConclusaoDaPreAnaliseDto>>(
    (comando, contexto) => this.api.concluir(comando, contexto),
  );
  readonly reabertura = new ComandoSobreOCadastro<ComandoDaPreAnalise<Record<string, never>>>(
    (comando, contexto) => this.api.reabrir(comando, contexto),
  );
  /** Só depois de tentar concluir a tela aponta o que falta marcar. */
  readonly tentouConcluir = signal(false);
  /** Enquanto a conclusão não se resolve, as marcações não mudam. */
  readonly concluindo = computed(
    () => this.conclusao.enviando() || this.conclusao.semConfirmacao() !== null,
  );

  descartar(): void {
    this.tentouConcluir.set(false);
    this.conclusao.descartar();
    this.reabertura.descartar();
  }
}
