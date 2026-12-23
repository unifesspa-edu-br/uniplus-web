import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, input } from '@angular/core';
import type { DadoDeclaradoDto } from '@uniplus/shared-data/selecao';
import {
  RespostaExibidaComponent,
  valorExibido,
  type ValorExibido,
} from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { DadoDirective, ListaDeDadosComponent } from '@uniplus/shared-ui/components';

import type { PontoEnviado } from './ponto-enviado';

interface DadoNaTela {
  readonly chave: string;
  readonly rotulo: string;
  /** Nulo quando não há valor a mostrar, e a situação diz por quê. */
  readonly exibido: ValorExibido | null;
  readonly situacao: string;
  readonly ponto: PontoEnviado;
}

/** A pessoa da família a que os dados pertencem. */
export interface OcorrenciaDosDados {
  readonly id: string;
  readonly titulo: string;
}

function pontoDoDado(dado: DadoDeclaradoDto, ocorrencia: OcorrenciaDosDados | null): PontoEnviado {
  return {
    titulo: ocorrencia ? `${dado.rotulo}, ${ocorrencia.titulo}` : dado.rotulo,
    formularioCodigo: dado.formularioCodigo,
    dadoCodigo: dado.dadoCodigo,
    ocorrenciaId: ocorrencia?.id,
    pedidos: dado.pedidosDeReenvio ?? [],
  };
}

function dadoNaTela(dado: DadoDeclaradoDto, ocorrencia: OcorrenciaDosDados | null): DadoNaTela {
  const semValor = dado.semAcesso || dado.valor === undefined || dado.valor === null;
  return {
    chave: dado.dadoCodigo,
    rotulo: dado.rotulo,
    exibido: semValor ? null : valorExibido(dado.tipo.codigo, dado.valor, dado.componente.codigo),
    situacao: dado.semAcesso ? 'Sem acesso' : 'Sem resposta',
    ponto: pontoDoDado(dado, ocorrencia),
  };
}

@Component({
  selector: 'sel-itens-de-dados-declarados',
  standalone: true,
  imports: [NgTemplateOutlet, DadoDirective, ListaDeDadosComponent, RespostaExibidaComponent],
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
  readonly ocorrencia = input<OcorrenciaDosDados | null>(null);
  readonly acao = input<TemplateRef<{ $implicit: PontoEnviado }> | null>(null);
  protected readonly dados = computed(() =>
    this.itens().map((item) => dadoNaTela(item, this.ocorrencia())),
  );
}
