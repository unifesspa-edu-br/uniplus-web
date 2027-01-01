import type { FaseDoEnvio } from '@uniplus/shared-core/http';
import { Injectable, inject, signal } from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { VersaoPendenteDto } from '@uniplus/shared-data/autorizacao';
import { telaAberta } from '../../../shared/escrita';
import { DocumentoDaVersaoService, type DesfechoDoDocumento } from './documento-da-versao.service';
import { EscritaDoPerfil } from './escrita-do-perfil';

/**
 * O envio do PDF de uma versão pendente cujo documento não seguiu: ainda sem arquivo ou recusado na
 * verificação. Depois de qualquer falha a tela relê a versão, porque o documento pode já ter sido
 * registrado ou confirmado, e a próxima tentativa segue o estado lido.
 */
@Injectable()
export class ReenvioDoDocumento {
  private readonly documento = inject(DocumentoDaVersaoService);
  private readonly escrita = inject(EscritaDoPerfil);
  private readonly notificacoes = inject(NotificationService);
  readonly erro = signal<string | null>(null);
  readonly fase = signal<FaseDoEnvio | null>(null);
  /** O arquivo guardado para a nova tentativa: o mesmo objeto repete o envio e a sua identificação. */
  readonly arquivoDoDocumento = signal<File | null>(null);
  /** O perfil dono do envio em curso: o andamento não aparece em outro. */
  readonly perfilEmEnvio = signal<string | null>(null);
  private readonly registrarFase = (fase: FaseDoEnvio): void => this.fase.set(fase);
  private readonly aberta = telaAberta();
  /** O perfil aberto agora: a resposta do envio vale para ele quando for o dono. */
  private perfilAberto: string | null = null;

  /** O arquivo e o desfecho do envio de um perfil não passam para outro. */
  abrirPerfil(perfilId: string): void {
    this.perfilAberto = perfilId;
    this.esquecerArquivo();
  }

  enviar(perfilId: string, versao: VersaoPendenteDto, arquivo: File | null): Promise<void> {
    if (arquivo === null) {
      this.esquecerArquivo();
      return Promise.resolve();
    }
    this.arquivoDoDocumento.set(arquivo);
    return this.escrita.executar(
      'documento',
      () => this.reenviar(perfilId, versao, arquivo),
      (mensagem) => this.aoFalhar(perfilId, mensagem),
    );
  }

  private aoFalhar(perfilId: string, mensagem: string): void {
    if (this.perfilAberto === perfilId) this.erro.set(mensagem);
  }

  private envioAindaVale(perfilId: string): boolean {
    return this.aberta() && this.perfilAberto === perfilId;
  }

  /** Esquece o arquivo guardado e a falha anterior: o campo trocou o arquivo ou a versão mudou. */
  esquecerArquivo(): void {
    this.arquivoDoDocumento.set(null);
    this.erro.set(null);
  }

  private async reenviar(
    perfilId: string,
    versao: VersaoPendenteDto,
    arquivo: File,
  ): Promise<void> {
    this.erro.set(null);
    this.perfilEmEnvio.set(perfilId);
    try {
      const desfecho = await this.documento.reenviar(perfilId, versao, arquivo, this.registrarFase);
      if (this.envioAindaVale(perfilId)) this.informarDesfechoDoEnvio(desfecho);
    } finally {
      this.concluirEnvio(perfilId);
    }
  }

  private concluirEnvio(perfilId: string): void {
    this.fase.set(null);
    if (this.perfilEmEnvio() === perfilId) this.perfilEmEnvio.set(null);
    if (this.aberta() && this.perfilAberto === perfilId) this.escrita.recarregar();
  }

  private informarDesfechoDoEnvio(desfecho: DesfechoDoDocumento): void {
    if (desfecho.ok) {
      this.arquivoDoDocumento.set(null);
      this.notificacoes.success('Documento enviado', 'Ele segue para verificação.');
    } else this.erro.set(this.documento.textoDaFalha(desfecho));
  }
}
