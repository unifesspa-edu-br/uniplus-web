import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { DocumentoDispensadoDto, RespostaQueDispensouDto } from '@uniplus/shared-data/selecao';

import { idDaPessoa } from './identificacao-do-documento';
import { ItensDeDadosDeclaradosComponent } from '../../comum-das-bancas/itens-de-dados-declarados.component';

type Pessoa = NonNullable<RespostaQueDispensouDto['pessoa']>;

function nomeDe({ nome, rotulo }: Pessoa): string {
  return nome ?? rotulo;
}

function descricaoDe(documento: DocumentoDispensadoDto): string {
  const { exigencia, pessoa, grupoRotulo, outraRespostaTambemDispensou } = documento;
  const deQuem = pessoa ? `, de ${nomeDe(pessoa)}` : '';
  const grupo = grupoRotulo ? `, de todo o grupo ${grupoRotulo}` : '';
  const outra = outraRespostaTambemDispensou ? ' (outra resposta também o dispensou)' : '';
  return `${exigencia.nome}${deQuem}${grupo}${outra}`;
}

function linhaDe({ pessoa, resposta, documentos }: RespostaQueDispensouDto) {
  return {
    chave: `${pessoa ? idDaPessoa(pessoa) : ''}:${resposta.dadoCodigo}`,
    deQuem: pessoa ? nomeDe(pessoa) : 'Pessoa candidata',
    respostas: [resposta],
    documentos: documentos.map(descricaoDe),
  };
}

/** O que não foi pedido e a resposta que decidiu isso, para a banca comparar com o recebido. */
@Component({
  selector: 'sel-documentos-nao-pedidos',
  standalone: true,
  imports: [ItensDeDadosDeclaradosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (linhas().length > 0) {
      <section class="form-grid form-grid--1col">
        <h2>Documentos não pedidos</h2>
        <p>Estes documentos não foram pedidos por causa das respostas do formulário.</p>
        <ul class="u-list gap-4 wrap-anywhere">
          @for (linha of linhas(); track linha.chave) {
            <li class="min-w-0">
              <p>Resposta de: {{ linha.deQuem }}</p>
              <sel-itens-de-dados-declarados [itens]="linha.respostas" />
              <p>Documentos não pedidos:</p>
              <ul class="u-list">
                @for (documento of linha.documentos; track $index) {
                  <li>{{ documento }}</li>
                }
              </ul>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class DocumentosNaoPedidosComponent {
  /** Ausente nas bancas que não recebem a informação. A ordem é a da API. */
  readonly respostas = input.required<readonly RespostaQueDispensouDto[] | null | undefined>();
  protected readonly linhas = computed(() => (this.respostas() ?? []).map(linhaDe));
}
