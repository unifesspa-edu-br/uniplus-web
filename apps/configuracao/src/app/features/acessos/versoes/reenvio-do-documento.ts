import type { FaseDoEnvio } from '@uniplus/shared-core/http';
import { Injectable, inject, signal } from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { VersaoPendenteDto } from '@uniplus/shared-data/autorizacao';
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
  private readonly registrarFase = (fase: FaseDoEnvio): void => this.fase.set(fase);
  /** Cresce a cada troca de perfil: a resposta do envio pedido no anterior deixa de valer. */
  private geracao = 0;

  /** O arquivo e o desfecho do envio de um perfil não passam para outro. */
  abandonar(): void {
    this.geracao++;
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
      (mensagem) => this.erro.set(mensagem),
    );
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
    const geracao = this.geracao;
    this.erro.set(null);
    try {
      const desfecho = await this.documento.reenviar(perfilId, versao, arquivo, this.registrarFase);
      if (geracao === this.geracao) this.informarDesfechoDoEnvio(desfecho);
    } finally {
      this.fase.set(null);
      if (geracao === this.geracao) this.escrita.recarregar();
    }
  }

  private informarDesfechoDoEnvio(desfecho: DesfechoDoDocumento): void {
    if (desfecho.ok) {
      this.arquivoDoDocumento.set(null);
      this.notificacoes.success('Documento enviado', 'Ele segue para verificação.');
    } else this.erro.set(desfecho.mensagem);
  }
}
