import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { TermoDoPedidoDto } from '@uniplus/shared-data/autorizacao';
import { CodigoDeVerificacaoComponent } from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

/** O termo fixado no pedido e a evidência do aceite: quem aceitou, quando, a versão e o resumo. */
@Component({
  selector: 'cfg-evidencia-do-termo',
  standalone: true,
  imports: [DateBrPipe, CodigoDeVerificacaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './termo-de-responsabilidade.component.css',
  template: `
    <section class="panel" aria-labelledby="cfg-evidencia-do-termo">
      <div class="panel-head">
        <h2 id="cfg-evidencia-do-termo" class="panel-head__title">
          Termo de confidencialidade e responsabilidade
        </h2>
      </div>
      <dl class="cfg-descricao panel-body">
        <dt>Versão fixada no pedido</dt>
        <dd>{{ termo().numero }}</dd>
        <dt>Código de verificação do texto</dt>
        <dd>
          <ui-codigo-de-verificacao [codigo]="termo().resumo" nome="do texto fixado no pedido" />
        </dd>
        <dt>Aceite</dt>
        @if (termo().aceite; as aceite) {
          <dd>
            Aceito por {{ aceite.pessoa.nome ?? 'pessoa não identificada' }} em
            {{ aceite.aceitoEm | dateBr: 'datetime' }}, versão {{ aceite.numero }}.
            <span>Código de verificação do texto aceito</span>
            <ui-codigo-de-verificacao [codigo]="aceite.resumo" nome="do texto aceito" />
          </dd>
        } @else {
          <dd>Aguarda o aceite do beneficiário.</dd>
        }
      </dl>
    </section>
  `,
})
export class EvidenciaDoTermoComponent {
  readonly termo = input.required<TermoDoPedidoDto>();
}
