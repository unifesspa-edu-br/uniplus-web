import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, input } from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';

import { ArquivosDoDocumentoComponent } from '../../comum-das-bancas/arquivos-do-documento.component';
import { DadosParaConferirComponent } from '../../comum-das-bancas/dados-para-conferir.component';
import { porPessoa } from '../../comum-das-bancas/por-pessoa';
import type { DocumentoDoCadastro } from './documento-do-cadastro';
import { PedidosFeitosComponent } from './pedidos-feitos.component';
import type { PontoEnviado } from './ponto-enviado';

/** Os documentos sem decisão a tomar: em consulta, ou os que a exigência não obriga. */
@Component({
  selector: 'sel-documentos-do-cadastro',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    AlertComponent,
    ArquivosDoDocumentoComponent,
    DadosParaConferirComponent,
    PedidosFeitosComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-grid form-grid--1col">
      <h2>{{ titulo() }}</h2>
      @for (pessoa of pessoas(); track pessoa.id) {
        <h3>{{ pessoa.rotulo }}</h3>
        @for (documento of pessoa.documentos; track documento.chave) {
          <article class="field-group">
            <h4>
              {{ documento.exigencia }}
              @if (documento.arquivoReenviado) {
                <span class="tag">Arquivo reenviado</span>
              }
            </h4>
            <p>Situação da entrega: {{ documento.entrega }}</p>
            @if (arquivosAlterados().has(documento.chave)) {
              <p>Os arquivos deste documento mudaram desde que você abriu o cadastro.</p>
            }
            @if (documento.aviso) {
              <ui-alert variant="warning" [dynamic]="false">{{ documento.aviso }}</ui-alert>
            }
            <sel-dados-para-conferir [documento]="documento" />
            <sel-arquivos-do-documento
              [documento]="documento.titulo"
              [arquivos]="documento.arquivos"
            />
            <sel-pedidos-feitos [titulo]="documento.titulo" [pedidos]="documento.pedidos" />
            @if (acao(); as modelo) {
              <ng-container *ngTemplateOutlet="modelo; context: { $implicit: documento }" />
            }
          </article>
        }
      }
    </section>
  `,
})
export class DocumentosDoCadastroComponent {
  readonly titulo = input('Documentos');
  readonly documentos = input.required<readonly DocumentoDoCadastro[]>();
  readonly arquivosAlterados = input<ReadonlySet<string>>(new Set());
  /** O que se faz com cada documento, abaixo dos arquivos dele. */
  readonly acao = input<TemplateRef<{ $implicit: PontoEnviado }> | null>(null);
  protected readonly pessoas = computed(() => porPessoa(this.documentos()));
}
