import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type TemplateRef,
} from '@angular/core';

import { TagComponent } from '@uniplus/shared-ui/components';
import {
  type DocumentoExigido,
  etiquetaDaObrigatoriedade,
  ListaDeDocumentosComponent,
} from '../lista-de-documentos/lista-de-documentos';
import type { GrupoDeDocumentos, ItemDeComprovacao } from './regras-de-documentos';
import { textoDoGrupo } from './textos-das-regras-de-documentos';
import { agruparDocumentosConsecutivos } from './trechos-de-documentos';

/**
 * A estrutura de regras dos documentos na tela: os documentos seguidos numa lista só e as escolhas entre
 * alternativas em listas contidas em outras, cada uma com o nome dela.
 */
@Component({
  selector: 'insc-estrutura-dos-documentos',
  standalone: true,
  imports: [ListaDeDocumentosComponent, NgTemplateOutlet, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host,
    .estrutura-dos-documentos__grupo {
      display: grid;
      gap: var(--space-3);
    }
    .estrutura-dos-documentos__grupo {
      max-width: 68ch;
      overflow-wrap: anywhere;
    }
    p {
      margin: 0;
    }
    .estrutura-dos-documentos__itens {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0 0 0 var(--space-4);
      border-inline-start: 2px solid var(--border-subtle);
      list-style: none;
    }
  `,
  template: `
    <ng-template #listaDeDocumentos let-documentos>
      <insc-lista-de-documentos
        [documentos]="documentos"
        [semDocumentos]="semDocumentos()"
        [acao]="acao()"
        [nivelDoNome]="nivelDoNome()"
      />
    </ng-template>

    <ng-template #grupoDeDocumentos let-grupo>
      <div class="estrutura-dos-documentos__grupo">
        <!-- A etiqueta fica no parágrafo que nomeia a lista: o leitor de tela a ouve com o título. -->
        <p [id]="idBase() + '-documentos-' + grupo.chave">
          {{ texto(grupo) }}
          @if (obrigatoriedade(grupo); as etiqueta) {
            <ui-tag [variant]="etiqueta.variante">{{ etiqueta.texto }}</ui-tag>
          }
        </p>
        <ul
          class="estrutura-dos-documentos__itens"
          role="list"
          [attr.aria-labelledby]="idBase() + '-documentos-' + grupo.chave"
        >
          @for (item of grupo.itens; track $index) {
            <li>
              @if (item.forma === 'DOCUMENTO') {
                <ng-container
                  *ngTemplateOutlet="listaDeDocumentos; context: { $implicit: [item.documento] }"
                />
              } @else {
                <ng-container *ngTemplateOutlet="grupoDeDocumentos; context: { $implicit: item }" />
              }
            </li>
          }
        </ul>
      </div>
    </ng-template>

    @for (trecho of trechos(); track $index) {
      @if (trecho.tipo === 'LISTA') {
        <ng-container
          *ngTemplateOutlet="listaDeDocumentos; context: { $implicit: trecho.documentos }"
        />
      } @else {
        <ng-container *ngTemplateOutlet="grupoDeDocumentos; context: { $implicit: trecho.grupo }" />
      }
    } @empty {
      <p>{{ semDocumentos() }}</p>
    }
  `,
})
export class EstruturaDosDocumentosComponent {
  readonly regras = input.required<readonly ItemDeComprovacao[]>();
  /** A ação de cada documento, como o envio do arquivo; sem ela, a estrutura só informa. */
  readonly acao = input<TemplateRef<{ $implicit: DocumentoExigido }> | null>(null);
  /** O que dizer quando nada é pedido. */
  readonly semDocumentos = input.required<string>();
  /** O prefixo dos ids dos grupos. */
  readonly idBase = input.required<string>();
  /** O nível de título anunciado no nome de cada documento; nulo, o do próprio elemento. */
  readonly nivelDoNome = input<number | null>(null);

  /** O primeiro nível da estrutura de regras, com os documentos seguidos numa lista só. */
  protected readonly trechos = computed(() => agruparDocumentosConsecutivos(this.regras()));

  protected readonly obrigatoriedade = etiquetaDaObrigatoriedade;

  protected texto(grupo: GrupoDeDocumentos): string {
    return textoDoGrupo(grupo);
  }
}
