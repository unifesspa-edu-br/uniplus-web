import { computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import {
  EnvioComDesfecho,
  ProblemI18nService,
  SignedUploadClient,
} from '@uniplus/shared-core/http';
import {
  PortariasApi,
  type EnvioDoTermoDto,
  type LocalDaPortaria,
} from '@uniplus/shared-data/selecao';

import {
  enviarAoArmazenamentoDoTermo,
  type DependenciasDoTermo,
  type DesfechoDoTermo,
  type RegistroDoTermo,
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
  readonly conferi = new FormControl(false, { nonNullable: true });
  private readonly falha = signal('');
  private readonly registro: EnvioComDesfecho<RegistroDoTermo, EnvioDoTermoDto>;

  readonly recusa = computed(() => this.registro.recusa());
  readonly falhaDoArquivo = this.falha.asReadonly();

  constructor(private readonly dependencias: DependenciasDoTermo) {
    this.registro = new EnvioComDesfecho<RegistroDoTermo, EnvioDoTermoDto>({
      chamar: ({ portaria, arquivo }, contexto) =>
        dependencias.api.iniciarTermo(portaria, arquivo.size, contexto),
      identificar: () => 'arquivo do termo',
      conteudoDaChave: ({ portaria, arquivo }) => ({ ...portaria, arquivo: arquivo.size }),
    });
  }

  /** Há o que mandar e a assinatura foi conferida. */
  pronto(): boolean {
    return (this.enviado() !== null || this.arquivo() !== null) && this.conferi.value;
  }

  escolher(arquivo: File | null): void {
    if (arquivo !== this.arquivo()) this.registro.descartar();
    this.arquivo.set(arquivo);
    this.esquecerEnvio();
    this.conferi.reset(false);
  }

  esquecerEnvio(): void {
    this.registro.descartar();
    this.enviado.set(null);
    this.falha.set('');
  }

  /** A recusa definitiva é da tentativa anterior; a sem resposta guarda a chave e fica. */
  esquecerRecusa(): void {
    if (this.registro.recusa() !== null && this.registro.semConfirmacao() === null) {
      this.registro.descartar();
    }
  }

  limpar(): void {
    this.escolher(null);
    this.registro.descartar();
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
    this.falha.set('');
    try {
      return await this.registrarEEnviar(portaria, arquivo, aindaVale);
    } finally {
      if (aindaVale()) this.enviando.set(false);
    }
  }

  private async registrarEEnviar(
    portaria: LocalDaPortaria,
    arquivo: File,
    aindaVale: () => boolean,
  ): Promise<TermoEnviado | undefined> {
    const registro = await this.registrar(portaria, arquivo);
    if (registro === null) return undefined;
    const resultado = await enviarAoArmazenamentoDoTermo(this.dependencias, arquivo, registro);
    return aindaVale() ? this.concluir(resultado) : undefined;
  }

  private async registrar(
    portaria: LocalDaPortaria,
    arquivo: File,
  ): Promise<EnvioDoTermoDto | null> {
    const desfecho = await this.registro.enviar({ portaria, arquivo });
    if (desfecho !== 'aceito') return null;
    return this.registro.resposta();
  }

  private concluir(resultado: DesfechoDoTermo): TermoEnviado | undefined {
    if ('falha' in resultado) {
      this.falha.set(resultado.falha);
      return undefined;
    }
    this.enviado.set(resultado.termo);
    return resultado.termo;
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
