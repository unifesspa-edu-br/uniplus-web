import { Injectable } from '@angular/core';

/**
 * Identifica cada escolha de arquivo, para que só a última valha quando duas leituras correm ao
 * mesmo tempo. A tela com mais de um botão de escolha a fornece, e os botões passam a dividi-la.
 */
@Injectable()
export class UltimaLeituraDeDocumento {
  private ultima = 0;

  /** Começa uma leitura e devolve a pergunta «ainda é a última?», a fazer quando ela terminar. */
  iniciar(): () => boolean {
    const esta = ++this.ultima;
    return () => esta === this.ultima;
  }
}
