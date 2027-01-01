import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ResultadoDoDocumentoCodigo,
  SituacaoDoDocumentoNoReexameCodigo,
  type ConclusaoDoDocumentoDto,
} from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { ArquivosDoDocumentoComponent } from '../../comum-das-bancas/arquivos-do-documento.component';
import { DadosParaConferirComponent } from '../../comum-das-bancas/dados-para-conferir.component';
import { SEM_ACESSO_AO_DOCUMENTO } from '../../comum-das-bancas/decisao-do-documento.component';
import {
  DecisaoRegistradaComponent,
  type DecisaoEmLeitura,
} from '../../comum-das-bancas/decisao-registrada.component';
import { porPessoa } from '../../comum-das-bancas/por-pessoa';
import { ContextoDoDocumentoComponent } from './contexto-do-documento.component';
import type { DocumentoDoReexame } from './documento-do-reexame';

const SITUACAO_EM_LEITURA: Readonly<Record<SituacaoDoDocumentoNoReexameCodigo, string>> = {
  [SituacaoDoDocumentoNoReexameCodigo.PENDENTE]: 'Aguardando a conclusão da banca',
  [SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO]:
    'Aguardando a verificação de segurança',
  [SituacaoDoDocumentoNoReexameCodigo.CONCLUIDO]: 'Reexame concluído',
  [SituacaoDoDocumentoNoReexameCodigo.NAO_REEXAMINADO]:
    'Não reexaminado: nenhum arquivo pôde ser aberto',
};
const RESULTADO: Readonly<Record<ResultadoDoDocumentoCodigo, string>> = {
  [ResultadoDoDocumentoCodigo.ACEITO]: 'Aceito',
  [ResultadoDoDocumentoCodigo.NAO_ACEITO]: 'Não aceito',
};

/** Os documentos reenviados em leitura, com a conclusão de quem já foi reexaminado. */
@Component({
  selector: 'sel-documentos-do-reexame',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ValorEmConsultaComponent,
    ArquivosDoDocumentoComponent,
    ContextoDoDocumentoComponent,
    DadosParaConferirComponent,
    DecisaoRegistradaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>{{ titulo() }}</h2>
      @for (pessoa of pessoas(); track pessoa.id) {
        <h3>{{ pessoa.rotulo }}</h3>
        @for (documento of pessoa.documentos; track documento.itemId) {
          <ng-template #miolo let-documento>
            @if (documento.semAcesso) {
              <p>{{ semAcessoAoDocumento }}</p>
            }
            <sel-dados-para-conferir [documento]="documento" />
            <sel-arquivos-do-documento
              [documento]="documento.titulo"
              [arquivos]="documento.arquivos"
            />
            <sel-contexto-do-documento [documento]="documento" />
          </ng-template>
          @if (documento.conclusao; as conclusao) {
            <sel-decisao-registrada
              [titulo]="documento.exigencia"
              [decisao]="decisaoDaConclusao(conclusao)"
              [motivo]="conclusao.motivo?.descricao ?? null"
            >
              <ui-valor-em-consulta rotulo="Resultado" [valor]="resultado(conclusao.resultado)" />
              <ng-container
                [ngTemplateOutlet]="miolo"
                [ngTemplateOutletContext]="{ $implicit: documento }"
              />
            </sel-decisao-registrada>
          } @else {
            <article class="field-group form-grid form-grid--1col">
              <h4>{{ documento.exigencia }}</h4>
              <p>{{ situacaoEmLeitura(documento.situacaoDoReexame.codigo) }}</p>
              <ng-container
                [ngTemplateOutlet]="miolo"
                [ngTemplateOutletContext]="{ $implicit: documento }"
              />
            </article>
          }
        }
      }
    </section>
  `,
})
export class DocumentosDoReexameComponent {
  readonly titulo = input('Documentos');
  readonly documentos = input.required<readonly DocumentoDoReexame[]>();
  protected readonly semAcessoAoDocumento = SEM_ACESSO_AO_DOCUMENTO;
  protected readonly pessoas = computed(() => porPessoa(this.documentos()));

  protected situacaoEmLeitura(codigo: SituacaoDoDocumentoNoReexameCodigo): string {
    return SITUACAO_EM_LEITURA[codigo];
  }

  protected resultado(codigo: ResultadoDoDocumentoCodigo): string {
    return RESULTADO[codigo];
  }

  protected decisaoDaConclusao(conclusao: ConclusaoDoDocumentoDto): DecisaoEmLeitura {
    return {
      resultado: conclusao.resultado,
      motivoId: conclusao.motivo?.motivoDeDecisaoId ?? null,
      texto: conclusao.texto ?? null,
      itensDoEdital: conclusao.itensDoEdital,
      dataDeEmissao: conclusao.dataDeEmissao ?? null,
      dataDeVencimento: conclusao.dataDeVencimento ?? null,
    };
  }
}
