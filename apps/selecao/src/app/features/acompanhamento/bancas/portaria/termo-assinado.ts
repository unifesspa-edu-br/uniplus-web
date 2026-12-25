import { computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ProblemI18nService, SignedUploadClient } from '@uniplus/shared-core/http';
import { PortariasApi, type LocalDaPortaria } from '@uniplus/shared-data/selecao';

import {
  enviarTermo,
  type DependenciasDoTermo,
  type DesfechoDoTermo,
  type TermoEnviado,
} from './envio-do-termo';

/**
 * O termo que uma janela anexa: o arquivo escolhido, o já enviado ao armazenamento e a conferência
 * da assinatura, que é só da tela. Outro arquivo é outro termo.
 */
export class TermoAssinado {
  readonly arquivo = signal<File | null>(null);
  readonly enviado = signal<TermoEnviado | null>(null);
  readonly enviando = signal(false);
  private readonly desfecho = signal<DesfechoDoTermo | null>(null);
  readonly conferi = new FormControl(false, { nonNullable: true });

  readonly recusa = computed(() => {
    const desfecho = this.desfecho();
    return desfecho !== null && 'recusa' in desfecho ? desfecho.recusa : null;
  });
  readonly falhaDoArquivo = computed(() => {
    const desfecho = this.desfecho();
    return desfecho !== null && 'falha' in desfecho ? desfecho.falha : '';
  });

  constructor(private readonly dependencias: DependenciasDoTermo) {}

  /** Há o que mandar e a assinatura foi conferida. */
  pronto(): boolean {
    return (this.enviado() !== null || this.arquivo() !== null) && this.conferi.value;
  }

  escolher(arquivo: File | null): void {
    this.arquivo.set(arquivo);
    this.esquecerEnvio();
    this.conferi.reset(false);
  }

  esquecerEnvio(): void {
    this.enviado.set(null);
    this.desfecho.set(null);
  }

  limpar(): void {
    this.escolher(null);
    this.enviando.set(false);
  }

  /** O termo que um envio sem resposta levou: volta como enviado e conferido. */
  restaurar(termo: TermoEnviado | undefined): void {
    this.enviado.set(termo ?? null);
    this.conferi.setValue(termo !== undefined);
  }

  /**
   * O termo já enviado, ou o envio do arquivo escolhido. `undefined` quando não se deve seguir: o
   * envio falhou, ou a tela mudou enquanto ele corria.
   */
  async obter(
    portaria: LocalDaPortaria,
    aindaVale: () => boolean,
  ): Promise<TermoEnviado | undefined> {
    const arquivo = this.arquivo();
    const enviado = this.enviado();
    if (enviado !== null || arquivo === null) return enviado ?? undefined;
    return this.enviar(portaria, arquivo, aindaVale);
  }

  private async enviar(
    portaria: LocalDaPortaria,
    arquivo: File,
    aindaVale: () => boolean,
  ): Promise<TermoEnviado | undefined> {
    this.enviando.set(true);
    this.desfecho.set(null);
    const desfecho = await enviarTermo(this.dependencias, portaria, arquivo);
    if (!aindaVale()) return undefined;
    this.enviando.set(false);
    this.desfecho.set(desfecho);
    if (!('termo' in desfecho)) return undefined;
    this.enviado.set(desfecho.termo);
    return desfecho.termo;
  }
}

/** Chamar em contexto de injeção. */
export function termoAssinado(): TermoAssinado {
  return new TermoAssinado({
    api: inject(PortariasApi),
    armazenamento: inject(SignedUploadClient),
    problemas: inject(ProblemI18nService),
  });
}
