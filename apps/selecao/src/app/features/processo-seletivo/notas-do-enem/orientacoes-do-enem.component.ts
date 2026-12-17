import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { LeiauteDoInepDto } from '@uniplus/shared-data/selecao';

import type { Leitura } from '../leitura';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';

/** A orientação de um card, recolhida: o que o arquivo é e qual leiaute ele segue. */
@Component({
  selector: 'sel-orientacoes-do-enem',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./compartilhado.css', './orientacoes-do-enem.component.css'],
  template: `
    <details class="notas__orientacoes">
      <summary>Orientações</summary>
      <div class="notas__orientacoes-corpo">
        @if (tipo() === 'ENVIO') {
          <p class="notas__texto">
            O envio reúne os CPFs dos inscritos da edição e os divide em partes, cada uma num
            arquivo de texto, um CPF por linha, no leiaute que o INEP espera. Envie cada parte ao
            INEP e importe o retorno de cada uma. Cada envio gerado fica registrado no histórico de
            envios.
          </p>
        } @else {
          <p class="notas__texto">
            Cada arquivo de retorno responde a uma parte do último envio: escolha a parte ao
            importar. O conteúdo do arquivo não é exibido nesta tela. Se alguma linha não conferir
            com o leiaute, o arquivo é recusado inteiro e nenhuma nota é gravada.
          </p>
        }
        <dl class="notas__leiautes">
          <div>
            <dt>{{ tipo() === 'ENVIO' ? 'Leiaute de envio' : 'Leiaute de retorno' }}</dt>
            @for (leiaute of lista(); track leiaute.codigo + leiaute.versao) {
              <dd>
                <strong>{{ leiaute.codigo }} {{ leiaute.versao }}</strong>
                <span class="notas__leiaute-descricao">{{ leiaute.descricao }}</span>
              </dd>
            } @empty {
              <dd class="notas__texto">Indisponível no momento.</dd>
            }
          </div>
        </dl>
      </div>
    </details>
  `,
})
export class OrientacoesDoEnemComponent {
  private readonly notas = inject(NotasDoEnemDoProcesso);

  readonly tipo = input.required<'ENVIO' | 'RETORNO'>();

  protected lista(): readonly LeiauteDoInepDto[] {
    const leitura: Leitura<readonly LeiauteDoInepDto[]> =
      this.tipo() === 'ENVIO' ? this.notas.leiautesDeEnvio() : this.notas.leiautesDeRetorno();
    return leitura.estado === 'lido' ? leitura.dados : [];
  }
}
