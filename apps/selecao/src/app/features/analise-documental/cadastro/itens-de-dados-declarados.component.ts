import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DadoDeclaradoDto } from '@uniplus/shared-data/selecao';
import {
  RespostaExibidaComponent,
  valorExibido,
  type ValorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';

interface DadoNaTela {
  readonly chave: string;
  readonly rotulo: string;
  /** Nulo quando não há valor a mostrar, e a situação diz por quê. */
  readonly exibido: ValorExibido | null;
  readonly situacao: string;
}

function dadoNaTela(dado: DadoDeclaradoDto, semResposta: string): DadoNaTela {
  const semValor = dado.semAcesso || dado.valor === undefined || dado.valor === null;
  return {
    chave: dado.dadoCodigo,
    rotulo: dado.rotulo,
    exibido: semValor ? null : valorExibido(dado.tipo.codigo, dado.valor, dado.componente.codigo),
    situacao: dado.semAcesso ? 'Sem acesso' : semResposta,
  };
}

@Component({
  selector: 'sel-itens-de-dados-declarados',
  standalone: true,
  imports: [DadoDirective, ListaDeDadosComponent, RespostaExibidaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-lista-de-dados [colunas]="2">
      @for (dado of dados(); track dado.chave) {
        <ng-template uiDado [rotulo]="dado.rotulo">
          @if (dado.exibido; as exibido) {
            <insc-resposta-exibida [exibido]="exibido" />
          } @else {
            {{ dado.situacao }}
          }
        </ng-template>
      }
    </ui-lista-de-dados>
  `,
})
export class ItensDeDadosDeclaradosComponent {
  readonly itens = input.required<readonly DadoDeclaradoDto[]>();
  readonly textoSemResposta = input('Sem resposta');
  protected readonly dados = computed(() =>
    this.itens().map((dado) => dadoNaTela(dado, this.textoSemResposta())),
  );
}
