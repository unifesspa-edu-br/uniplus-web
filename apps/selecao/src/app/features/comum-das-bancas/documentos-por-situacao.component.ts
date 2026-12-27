import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  TemplateRef,
  afterNextRender,
  computed,
  inject,
  input,
} from '@angular/core';
import { AnunciadorAoLeitorDeTela, RegiaoDeAvisoComponent } from '@uniplus/shared-ui/components';

import { ArquivosDoDocumentoComponent } from './arquivos-do-documento.component';
import { DadosParaConferirComponent } from './dados-para-conferir.component';
import { DecisaoDoDocumentoComponent } from './decisao-do-documento.component';
import type { DecisoesDosDocumentos } from './decisoes-dos-documentos';
import type { DocumentoADecidir } from './documento-a-decidir';
import type { ErrosDosDocumentos } from './erros-dos-documentos';
import { opcoesDosMotivos } from './opcoes-dos-motivos';
import { linhasPorSituacao, situacaoDoDocumento, tituloDoGrupo } from './situacao-dos-documentos';

/** Os documentos a decidir, agrupados por situação e, em cada grupo, por pessoa da família. */
@Component({
  selector: 'sel-documentos-por-situacao',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ArquivosDoDocumentoComponent,
    DadosParaConferirComponent,
    DecisaoDoDocumentoComponent,
    RegiaoDeAvisoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>Documentos</h2>
      <ui-regiao-de-aviso [aviso]="anunciador.aviso()" />
      @for (linha of linhas(); track linha.chave) {
        @switch (linha.tipo) {
          @case ('situacao') {
            <h3>{{ linha.texto }}</h3>
          }
          @case ('pessoa') {
            <h4>{{ linha.texto }}</h4>
          }
          @default {
            <sel-decisao-do-documento
              [titulo]="linha.documento.exigencia"
              [arquivoReenviado]="linha.documento.arquivoReenviado ?? false"
              [pessoa]="linha.documento.pessoa?.rotulo ?? ''"
              [situacaoDeEntrega]="linha.documento.entrega"
              [aviso]="linha.documento.aviso ?? ''"
              [semAcesso]="linha.documento.semAcesso"
              [datasQuandoAceito]="linha.documento.datasQuandoAceito"
              [formulario]="decisoes().campos.controls[linha.chave]"
              [valores]="decisoes().valores()[linha.chave]"
              [motivos]="motivos()"
              [erros]="erros()[linha.chave] ?? {}"
              (resultadoMarcado)="manterOFoco(linha.documento, $event)"
            >
              <sel-dados-para-conferir [documento]="linha.documento" />
              <sel-arquivos-do-documento
                [documento]="linha.documento.titulo"
                [arquivos]="linha.documento.arquivos"
              />
              @if (detalhes(); as modelo) {
                <ng-container *ngTemplateOutlet="modelo; context: { $implicit: linha.documento }" />
              }
            </sel-decisao-do-documento>
          }
        }
      }
    </section>
  `,
})
export class DocumentosPorSituacaoComponent {
  readonly decisoes = input.required<DecisoesDosDocumentos>();
  readonly erros = input.required<ErrosDosDocumentos>();
  readonly detalhes = input<TemplateRef<{ $implicit: DocumentoADecidir }> | null>(null);
  private readonly injector = inject(Injector);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly motivos = computed(() =>
    opcoesDosMotivos(this.decisoes().motivosDesfavoraveis()),
  );
  protected readonly linhas = computed(() =>
    linhasPorSituacao(this.decisoes().documentos(), this.decisoes().valores()),
  );

  /**
   * O documento decidido muda de grupo. Mover um elemento na página tira o foco dele: o foco volta
   * à mesma opção, que continua sendo o mesmo elemento, depois que a tela é redesenhada.
   */
  protected manterOFoco(documento: DocumentoADecidir, opcao: HTMLElement): void {
    const campos = this.decisoes().campos.controls[documento.itemId];
    const situacao = situacaoDoDocumento(documento.itemId, this.decisoes().valores());
    this.anunciador.dizer(`${documento.titulo}: grupo ${tituloDoGrupo(situacao)}.`);
    afterNextRender(
      () => {
        opcao.focus();
        // O campo de itens do edital saiu ou entrou na tela: o erro que ele deixou já não vale.
        campos.controls.itensDoEdital.updateValueAndValidity();
      },
      { injector: this.injector },
    );
  }
}
