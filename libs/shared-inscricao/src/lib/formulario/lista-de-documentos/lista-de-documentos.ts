import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, type TemplateRef, input } from '@angular/core';

import type { ModeloDocumentalCertameDto } from '@uniplus/shared-data/selecao';
import { TagComponent, type UiTagVariant } from '@uniplus/shared-ui/components';
import type { LugarNaEscolha } from '../formulario-do-candidato/lugar-na-escolha';
import { ArquivosDoModeloComponent } from './arquivos-do-modelo.component';

/** A exigência condicional vale só para quem está na situação que o edital descreve. */
const APLICABILIDADE_CONDICIONAL = 'CONDICIONAL';

/** Um documento que o processo exige, como o certame publicado o descreve. */
export interface DocumentoExigido {
  /** Identifica o documento entre duas avaliações; guarda o estado de quem o acompanha na linha. */
  readonly chave?: string;
  readonly rotulo: string;
  /** `GERAL` ou `CONDICIONAL`, como o certame publica a exigência. */
  readonly aplicabilidade?: string;
  /**
   * Como a exigência vale para o candidato, quando as respostas dele já foram avaliadas: dita numa
   * etiqueta, no lugar de a quem ela se aplica. Nula enquanto ainda não se sabe: nada se diz.
   */
  readonly situacao?: string | null;
  /** A cor da etiqueta da situação. */
  readonly varianteDaSituacao?: UiTagVariant;
  /** Junta pessoas de quem se pede: quem oferece a ação diz a situação de cada uma. */
  readonly situacaoPorPessoa?: boolean;
  readonly obrigatorio: boolean;
  /** O que o documento é numa escolha: aí, o obrigatório é o conjunto, dito no título dele. */
  readonly lugarNaEscolha?: LugarNaEscolha;
  /** Os formatos que o envio aceita para o documento. */
  readonly formatosAceitos?: readonly string[];
  /** O limite de tamanho de cada arquivo enviado para o documento. */
  readonly tamanhoMaximoBytes?: number;
  /** Quantas apresentações o documento pede, no mínimo. */
  readonly quantidadeMinima?: number;
  readonly formatos: { readonly qualquer: boolean; readonly lista: readonly string[] | null };
  readonly modelo: ModeloDocumentalCertameDto | null;
}

/** O que a etiqueta de um documento, ou de um conjunto deles, diz. */
export interface Etiqueta {
  readonly texto: string;
  readonly variante: UiTagVariant;
}

// O termo para a exigência não obrigatória aguarda o PO: "Facultativo" é o que o portal já usa.
const FACULTATIVO: Etiqueta = { texto: 'Facultativo', variante: 'neutral' };
const OBRIGATORIO: Etiqueta = { texto: 'Obrigatório', variante: 'warning' };
const UMA_DAS_OPCOES: Etiqueta = { texto: 'Uma das opções', variante: 'neutral' };

/**
 * A obrigatoriedade do documento, ou do conjunto, por escrito. Numa escolha, quem é obrigatório é o
 * conjunto: a opção diz que é uma das opções, e a parte dela só diz quando é facultativa.
 *
 * @returns nulo quando quem diz a obrigatoriedade é o título de um conjunto acima.
 */
export function etiquetaDaObrigatoriedade({
  obrigatorio,
  lugarNaEscolha,
}: {
  readonly obrigatorio?: boolean;
  readonly lugarNaEscolha?: LugarNaEscolha;
}): Etiqueta | null {
  if (lugarNaEscolha === 'OPCAO') return UMA_DAS_OPCOES;
  if (obrigatorio === false) return FACULTATIVO;
  return obrigatorio && lugarNaEscolha === undefined ? OBRIGATORIO : null;
}

/**
 * A lista dos documentos que o processo exige: o nome, se é obrigatório, a quem se aplica, os formatos
 * aceitos e o modelo para baixar, quando a exigência oferece um. O nome de cada documento é um `h4`: a
 * lista fica sempre sob um `h3` — a seção do formulário. Quem a põe sob outro título anuncia o nível
 * certo por `nivelDoNome`.
 */
@Component({
  selector: 'insc-lista-de-documentos',
  standalone: true,
  imports: [NgTemplateOutlet, TagComponent, ArquivosDoModeloComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Um cartão por documento, com a obrigatoriedade escrita na etiqueta — não só pela cor (WCAG 1.4.1).
  styles: `
    .lista-de-documentos {
      display: grid;
      gap: var(--space-3);
      max-width: 68ch;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .lista-de-documentos__item {
      display: grid;
      gap: var(--space-1);
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
    }
    .lista-de-documentos__cabeca {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .lista-de-documentos__nome {
      margin: 0;
      font-size: inherit;
      font-weight: var(--weight-semibold);
      overflow-wrap: anywhere;
    }
    .lista-de-documentos__meta,
    .lista-de-documentos__vazia {
      margin: 0;
    }
    .lista-de-documentos__meta {
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
  `,
  template: `
    @if (documentos().length === 0) {
      <p class="lista-de-documentos__vazia">{{ semDocumentos() }}</p>
    } @else {
      <ul class="lista-de-documentos" role="list">
        @for (documento of documentos(); track documento.chave ?? $index) {
          <li class="lista-de-documentos__item">
            <div class="lista-de-documentos__cabeca">
              <h4
                class="lista-de-documentos__nome"
                tabindex="-1"
                [attr.aria-level]="nivelDoNome()"
                [textContent]="documento.rotulo"
              ></h4>
              @if (obrigatoriedade(documento); as etiqueta) {
                <ui-tag [variant]="etiqueta.variante">{{ etiqueta.texto }}</ui-tag>
              }
              @if (situacao(documento); as etiqueta) {
                <ui-tag class="lista-de-documentos__situacao" [variant]="etiqueta.variante">
                  {{ etiqueta.texto }}
                </ui-tag>
              }
            </div>
            <p class="lista-de-documentos__meta">
              {{ detalhes(documento) }}
            </p>
            @if (documento.modelo; as modelo) {
              <insc-arquivos-do-modelo
                [modelo]="modelo"
                [documento]="documento.rotulo"
                [icone]="true"
              />
            }
            @if (acao(); as acao) {
              <ng-container *ngTemplateOutlet="acao; context: { $implicit: documento }" />
            }
          </li>
        }
      </ul>
    }
  `,
})
export class ListaDeDocumentosComponent {
  readonly documentos = input.required<readonly DocumentoExigido[]>();
  /** O que dizer quando a lista é vazia: só quem hospeda sabe o que a ausência significa ali. */
  readonly semDocumentos = input.required<string>();
  /**
   * Uma ação por documento, como o envio do arquivo exigido: o modelo recebe o documento. Sem ele, a
   * lista só informa.
   */
  readonly acao = input<TemplateRef<{ $implicit: DocumentoExigido }> | null>(null);
  /** O nível de título anunciado no nome de cada documento; nulo, o do próprio elemento. */
  readonly nivelDoNome = input<number | null>(null);

  protected readonly obrigatoriedade = etiquetaDaObrigatoriedade;

  protected situacao(documento: DocumentoExigido): Etiqueta | null {
    const { situacao, situacaoPorPessoa, varianteDaSituacao = 'neutral' } = documento;
    if (!situacao || (situacaoPorPessoa && this.acao())) return null;
    return { texto: situacao, variante: varianteDaSituacao };
  }

  /** A quem se aplica só se diz enquanto as respostas não foram avaliadas. */
  protected detalhes(documento: DocumentoExigido): string {
    const formatos = this.formatos(documento);
    return documento.situacao === undefined
      ? `${this.aQuemSeAplica(documento)} · ${formatos}`
      : formatos;
  }

  private aQuemSeAplica(documento: DocumentoExigido): string {
    return documento.aplicabilidade === APLICABILIDADE_CONDICIONAL
      ? 'Só para quem está na situação descrita no edital'
      : 'Todo candidato';
  }

  private formatos(documento: DocumentoExigido): string {
    const lista = documento.formatos.lista ?? [];
    return documento.formatos.qualquer || lista.length === 0
      ? 'Qualquer formato'
      : lista.join(', ');
  }
}
