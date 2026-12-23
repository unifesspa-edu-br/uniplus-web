import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';

/** O que a pessoa escreveu e a tela já não consegue enviar. */
@Component({
  selector: 'sel-texto-do-pedido-nao-enviado',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (preparo.textoNaoRegistrado(); as texto) {
      <section class="form-grid form-grid--1col">
        <h2>O que você escreveu e não foi registrado</h2>
        <p>Copie o que quiser guardar: ao sair desta tela o texto se perde.</p>
        @if (preparo.ponto(); as ponto) {
          <ui-valor-em-consulta rotulo="O que reenviar" [valor]="ponto.titulo" />
        }
        <ui-valor-em-consulta rotulo="Explicação do pedido" [valor]="texto" />
      </section>
    }
  `,
})
export class TextoDoPedidoNaoEnviadoComponent {
  protected readonly preparo = inject(PedidoDeReenvioEmPreparo);
}
