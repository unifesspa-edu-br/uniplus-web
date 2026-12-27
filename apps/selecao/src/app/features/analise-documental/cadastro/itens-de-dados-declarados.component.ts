import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, input } from '@angular/core';
import type { DadoDeclaradoDto } from '@uniplus/shared-data/selecao';
import {
  RespostaExibidaComponent,
  valorExibido,
  type ValorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';

import { PedidosFeitosComponent } from './pedidos-feitos.component';
import type { PontoEnviado } from './ponto-enviado';
import { pontoDoDado, type OcorrenciaDosDados } from './pontos-do-cadastro';

interface DadoNaTela {
  readonly chave: string;
  readonly rotulo: string;
  /** Nulo quando não há valor a mostrar, e a situação diz por quê. */
  readonly exibido: ValorExibido | null;
  readonly situacao: string;
  readonly ponto: PontoEnviado;
}

function dadoNaTela(
  dado: DadoDeclaradoDto,
  ocorrencia: OcorrenciaDosDados | null,
  semResposta: string,
  formularioCodigo: string,
): DadoNaTela {
  const semValor = dado.semAcesso || dado.valor === undefined || dado.valor === null;
  return {
    chave: dado.dadoCodigo,
    rotulo: dado.rotulo,
    exibido: semValor ? null : valorExibido(dado.tipo.codigo, dado.valor, dado.componente.codigo),
    situacao: dado.semAcesso ? 'Sem acesso' : semResposta,
    ponto: pontoDoDado(dado, ocorrencia, formularioCodigo),
  };
}

@Component({
  selector: 'sel-itens-de-dados-declarados',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    DadoDirective,
    ListaDeDadosComponent,
    PedidosFeitosComponent,
    RespostaExibidaComponent,
  ],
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
          <sel-pedidos-feitos [titulo]="dado.ponto.titulo" [pedidos]="dado.ponto.pedidos" />
          @if (acao(); as modelo) {
            <ng-container *ngTemplateOutlet="modelo; context: { $implicit: dado.ponto }" />
          }
        </ng-template>
      }
    </ui-lista-de-dados>
  `,
})
export class ItensDeDadosDeclaradosComponent {
  readonly itens = input.required<readonly DadoDeclaradoDto[]>();
  readonly formularioCodigo = input('');
  readonly textoSemResposta = input('Sem resposta');
  readonly ocorrencia = input<OcorrenciaDosDados | null>(null);
  readonly acao = input<TemplateRef<{ $implicit: PontoEnviado }> | null>(null);
  protected readonly dados = computed(() =>
    this.itens().map((item) =>
      dadoNaTela(item, this.ocorrencia(), this.textoSemResposta(), this.formularioCodigo()),
    ),
  );
}
