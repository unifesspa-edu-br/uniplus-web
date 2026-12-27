import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
} from '@angular/core';
import { AnunciadorAoLeitorDeTela, RegiaoDeAvisoComponent } from '@uniplus/shared-ui/components';

import {
  ArquivosDoDocumentoComponent,
  type CadastroDosArquivos,
} from '../cadastro/arquivos-do-documento.component';
import { DadosParaConferirComponent } from '../cadastro/dados-para-conferir.component';
import { PedidosFeitosComponent } from '../cadastro/pedidos-feitos.component';
import { DecisaoDoDocumentoComponent } from './decisao-do-documento.component';
import type { DocumentoDoParecer } from './documento-do-parecer';
import type { ErrosDoParecer } from './erros-do-parecer';
import { EstadoDoParecer } from './estado-do-parecer';
import { opcoesDosMotivos } from './opcoes-dos-motivos';
import { linhasPorSituacao, situacaoDoDocumento, tituloDoGrupo } from './situacao-dos-documentos';

/** Os documentos a decidir, agrupados por situação e, em cada grupo, por pessoa da família. */
@Component({
  selector: 'sel-documentos-por-situacao',
  standalone: true,
  imports: [
    ArquivosDoDocumentoComponent,
    DadosParaConferirComponent,
    DecisaoDoDocumentoComponent,
    PedidosFeitosComponent,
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
              [pessoa]="linha.documento.pessoa?.rotulo ?? ''"
              [situacaoDeEntrega]="linha.documento.entrega"
              [aviso]="linha.documento.aviso"
              [semAcesso]="linha.documento.semAcesso"
              [datasQuandoAceito]="linha.documento.datasQuandoAceito"
              [formulario]="estado.formulario.controls.documentos.controls[linha.chave]"
              [valores]="estado.valores().documentos[linha.chave]"
              [motivos]="motivos()"
              [erros]="erros().documentos[linha.chave] ?? {}"
              (resultadoMarcado)="manterOFoco(linha.documento, $event)"
            >
              <sel-dados-para-conferir [documento]="linha.documento" />
              <sel-arquivos-do-documento
                [cadastro]="cadastro()"
                [documento]="linha.documento.titulo"
                [arquivos]="linha.documento.arquivos"
              />
              <sel-pedidos-feitos
                [titulo]="linha.documento.titulo"
                [pedidos]="linha.documento.pedidos"
              />
            </sel-decisao-do-documento>
          }
        }
      }
    </section>
  `,
})
export class DocumentosPorSituacaoComponent {
  readonly cadastro = input.required<CadastroDosArquivos>();
  readonly erros = input.required<ErrosDoParecer>();
  private readonly injector = inject(Injector);
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  protected readonly motivos = computed(() => opcoesDosMotivos(this.estado.motivosDesfavoraveis()));
  protected readonly linhas = computed(() =>
    linhasPorSituacao(this.estado.documentos(), this.estado.valores()),
  );

  /**
   * O documento decidido muda de grupo. Mover um elemento na página tira o foco dele: o foco volta
   * à mesma opção, que continua sendo o mesmo elemento, depois que a tela é redesenhada.
   */
  protected manterOFoco(documento: DocumentoDoParecer, opcao: HTMLElement): void {
    const campos = this.estado.formulario.controls.documentos.controls[documento.itemId];
    const situacao = situacaoDoDocumento(documento.itemId, this.estado.valores());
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
