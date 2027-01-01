import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  ResultadoDoDocumentoCodigo,
  type ItemDoParecerRegistradoDto,
} from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

/** O que foi decidido sobre um documento. */
export type DecisaoEmLeitura = Pick<
  ItemDoParecerRegistradoDto,
  'resultado' | 'motivoId' | 'texto' | 'itensDoEdital' | 'dataDeEmissao' | 'dataDeVencimento'
>;

@Component({
  selector: 'sel-decisao-registrada',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'article', class: 'field-group form-grid form-grid--1col' },
  template: `
    @if (nivelDoTitulo() === 3) {
      <h3>{{ titulo() }}</h3>
    } @else {
      <h4>{{ titulo() }}</h4>
    }
    @if (decisao().dataDeEmissao; as emissao) {
      <ui-valor-em-consulta rotulo="Data de emissão" [valor]="data(emissao)" />
    }
    @if (decisao().dataDeVencimento; as vencimento) {
      <ui-valor-em-consulta rotulo="Data de vencimento" [valor]="data(vencimento)" />
    }
    @if (decisao().motivoId) {
      <ui-valor-em-consulta rotulo="Motivo" [valor]="motivo()" />
      <ui-valor-em-consulta rotulo="Texto da decisão" [valor]="decisao().texto" />
      <ui-valor-em-consulta
        rotulo="Itens do edital"
        [valor]="decisao().itensDoEdital"
        seVazio="Nenhum"
      />
    } @else if (decisao().resultado === codigo.NAO_ACEITO) {
      <p>O motivo e o texto desta decisão não aparecem para quem não pode abrir o documento.</p>
    }
    <ng-content />
  `,
})
export class DecisaoRegistradaComponent {
  readonly titulo = input.required<string>();
  readonly decisao = input.required<DecisaoEmLeitura>();
  /** A descrição do motivo; nula quando ele não está mais entre os oferecidos. */
  readonly motivo = input<string | null>(null);
  /** O nível do título na hierarquia de quem mostra a decisão. */
  readonly nivelDoTitulo = input<3 | 4>(4);
  protected readonly codigo = ResultadoDoDocumentoCodigo;

  protected data(data: string): string {
    return formatarDataBr(data);
  }
}
