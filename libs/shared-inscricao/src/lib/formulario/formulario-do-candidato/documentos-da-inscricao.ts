import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';

import { AlertComponent, TagComponent } from '@uniplus/shared-ui/components';
import { EnvioDoDocumentoComponent } from './envio-do-documento';
import { type PedidoDeCorrecao, PedidoDeCorrecaoComponent } from './pedido-de-correcao';
import {
  type ArquivoEnviado,
  campoDaExigencia,
  type EnvioDeDocumentos,
  type SituacaoDaExigencia,
} from './envio-de-documentos';
import { type ErroDoServidor, mensagemDosErros } from './formulario-do-candidato.model';
import { ListaDeDocumentosComponent } from '../lista-de-documentos/lista-de-documentos';
import {
  cartaoDoDocumento,
  comOMesmoArquivo,
  focarOCartao,
  queRecebeOArquivo,
} from './documento-que-recebe';
import { AGUARDE_A_VERIFICACAO } from './documentos-avaliados';
import {
  type DocumentoNaTela,
  type ExigenciaPedida,
  exigenciasPedidas,
  type ItemDeComprovacao,
} from './regras-de-documentos';
import { textoDoGrupo } from './textos-das-regras-de-documentos';
import type { AvaliacaoNaTela, PendenciaDaAvaliacao } from './modalidades-avaliadas';
import type { PermissaoDeEdicao } from './permissao-de-edicao';

type GrupoDeDocumentos = Exclude<ItemDeComprovacao, { forma: 'DOCUMENTO' }>;

/** Um trecho de um nível da estrutura de regras: documentos seguidos, que formam uma lista, ou um grupo. */
type Trecho =
  | { readonly tipo: 'LISTA'; readonly documentos: readonly DocumentoNaTela[] }
  | { readonly tipo: 'GRUPO'; readonly grupo: GrupoDeDocumentos };

/**
 * Os documentos que o edital pede nesta fase diante das respostas dadas até agora, como a API os calcula
 * (ADR-0143): o que já é exigido, o que pode ser exigido conforme as respostas que faltam, e as escolhas
 * entre alternativas, em listas contida em outras com nome. Leva às perguntas que decidem os que ainda podem ser
 * exigidos.
 */
function agruparDocumentosConsecutivos(regras: readonly ItemDeComprovacao[]): readonly Trecho[] {
  const trechos: Trecho[] = [];
  for (const elemento of regras) {
    if (elemento.forma !== 'DOCUMENTO') trechos.push({ tipo: 'GRUPO', grupo: elemento });
    else acrescentarDocumento(trechos, elemento.documento);
  }
  return trechos;
}

function acrescentarDocumento(trechos: Trecho[], documento: DocumentoNaTela): void {
  const ultimo = trechos.at(-1);
  if (ultimo?.tipo === 'LISTA') {
    trechos[trechos.length - 1] = { tipo: 'LISTA', documentos: [...ultimo.documentos, documento] };
  } else {
    trechos.push({ tipo: 'LISTA', documentos: [documento] });
  }
}

@Component({
  selector: 'insc-documentos-da-inscricao',
  standalone: true,
  imports: [
    AlertComponent,
    EnvioDoDocumentoComponent,
    ListaDeDocumentosComponent,
    NgTemplateOutlet,
    PedidoDeCorrecaoComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-busy]': 'avaliacao().calculando' },
  styles: `
    .documentos-da-inscricao,
    .documentos-da-inscricao__grupo {
      display: grid;
      gap: var(--space-3);
      max-width: 68ch;
    }
    .documentos-da-inscricao__aviso {
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    .documentos-da-inscricao p {
      margin: 0;
    }
    .documentos-da-inscricao__de-outro {
      overflow-wrap: anywhere;
    }
    .documentos-da-inscricao__itens {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0 0 0 var(--space-4);
      border-inline-start: 2px solid var(--border-subtle);
      list-style: none;
    }
    .documentos-da-inscricao__atalhos > li {
      min-width: 0;
      max-width: 100%;
    }
    .documentos-da-inscricao__atalhos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `,
  template: `
    <!-- O envio é por exigência e ocorrência: o documento que junta integrantes tem um campo por integrante. -->
    <ng-template #envioDoDocumento let-documento>
      @if (envioDeDocumentos(); as envio) {
        @for (exigida of documento.exigidas; track exigida.chave) {
          @if (pedidoNoCartao(exigida); as pedido) {
            <insc-pedido-de-correcao [pedido]="pedido" />
          }
          @if (exigida.exigenciaDeEnvioId) {
            <p
              class="documentos-da-inscricao__de-outro"
              [attr.data-campo]="queRecebe(exigida) ? null : campo(exigida)"
            >
              @if (correcaoPedida(exigida)) {
                <ui-tag variant="warning" [id]="idDaCorrecao(exigida)">Correção pedida</ui-tag>
              }
              @if (queRecebe(exigida); as recebe) {
                Usa o arquivo enviado em
                <button
                  type="button"
                  class="link-button"
                  [attr.aria-describedby]="correcaoPedida(exigida) ? idDaCorrecao(exigida) : null"
                  (click)="irAoDocumento(recebe)"
                >
                  {{ recebe.texto }}<span class="sr-only">, item que recebe o arquivo</span></button
                >.
              } @else {
                Usa o arquivo enviado em outro item deste formulário.
              }
            </p>
          } @else if (exigida.enviavel && pedeRascunho(exigida.ocorrenciaId)) {
            <p class="documentos-da-inscricao__aviso" [attr.data-campo]="campo(exigida)">
              Salve o rascunho para enviar o arquivo de {{ exigida.texto }}.
            </p>
          } @else if (exigida.enviavel) {
            <insc-envio-do-documento
              [attr.data-campo]="campo(exigida)"
              [erroDoServidor]="erroDe(exigida)"
              [alvo]="{
                chave: exigida.chave,
                exigenciaId: exigida.exigenciaId,
                ocorrenciaId: exigida.ocorrenciaId,
                nome: exigida.texto,
              }"
              [obrigatorio]="documento.obrigatorio"
              [formatos]="documento.formatos"
              [tamanhoMaximoBytes]="documento.tamanhoMaximoBytes"
              [quantidadeMinima]="documento.quantidadeMinima"
              [envio]="envio"
              [arquivos]="arquivosPorExigencia().get(exigida.chave) ?? SEM_ARQUIVOS"
              [situacao]="situacoes()[exigida.chave] ?? null"
              [podeEnviar]="
                podeEnviar() && exigida.acoes.podeEnviarArquivo && !somenteLeitura(exigida)
              "
              [somenteLeitura]="somenteLeitura(exigida)"
              [correcaoPedida]="correcaoPedida(exigida)"
              [soValeNoReenvio]="!gravada(exigida.ocorrenciaId)"
            />
          }
        }
      }
    </ng-template>

    <ng-template #listaDeDocumentos let-documentos>
      <insc-lista-de-documentos
        [documentos]="documentos"
        [semDocumentos]="semDocumentos()"
        [acao]="envioDeDocumentos() ? envioDoDocumento : null"
      />
    </ng-template>

    <ng-template #grupoDeDocumentos let-grupo>
      <div class="documentos-da-inscricao__grupo">
        <p [id]="idBase() + '-documentos-' + grupo.chave">{{ texto(grupo) }}</p>
        <ul
          class="documentos-da-inscricao__itens"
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

    <div class="documentos-da-inscricao">
      @if (regras() === null) {
        <p>Os documentos exigidos nesta fase são calculados a partir das respostas dadas.</p>
      } @else if (trechos().length === 0) {
        <p>{{ semDocumentos() }}</p>
      } @else {
        @for (trecho of trechos(); track $index) {
          @if (trecho.tipo === 'LISTA') {
            <ng-container
              *ngTemplateOutlet="listaDeDocumentos; context: { $implicit: trecho.documentos }"
            />
          } @else {
            <ng-container
              *ngTemplateOutlet="grupoDeDocumentos; context: { $implicit: trecho.grupo }"
            />
          }
        }
      }

      @if (pendencias().length > 0) {
        <p>Para saber se outros documentos são exigidos, falta responder:</p>
        <ul class="documentos-da-inscricao__atalhos">
          @for (pendencia of pendencias(); track pendencia.dadoCodigo) {
            <li>
              <button
                type="button"
                class="btn btn--tertiary btn--sm btn--quebrar-linha"
                (click)="irAoCampo.emit(pendencia.dadoCodigo)"
              >
                {{ pendencia.rotulo }}
              </button>
            </li>
          }
        </ul>
      }

      @if (aguardaVerificacao()) {
        <ui-alert variant="info" [dynamic]="false">{{ avisoDaVerificacao() }}</ui-alert>
      }

      @if (avaliacao().erro; as erro) {
        <ui-alert variant="warning" [dynamic]="false">
          {{ erro }}
          <p>
            <button type="button" class="btn btn--secondary btn--sm" (click)="tentarDeNovo.emit()">
              Tentar de novo
            </button>
          </p>
        </ui-alert>
      }
    </div>
  `,
})
export class DocumentosDaInscricaoComponent {
  readonly avaliacao = input.required<AvaliacaoNaTela>();
  /** Os documentos desta fase, na estrutura de regras da escolha; nula antes da primeira avaliação dos documentos. */
  readonly regras = input.required<readonly ItemDeComprovacao[] | null>();
  /** O que falta responder para decidir os documentos desta fase que podem ser exigidos. */
  readonly pendencias = input<readonly PendenciaDaAvaliacao[]>([]);
  /** O que dizer quando nada é pedido nesta fase. */
  readonly semDocumentos = input.required<string>();

  /**
   * Como o candidato envia os arquivos exigidos; nulo, a lista só informa, como na pré-visualização do
   * administrador.
   */
  readonly envioDeDocumentos = input<EnvioDeDocumentos | null>(null);
  /**
   * Os arquivos que a API já registrou, com a chave da exigência e da ocorrência (`ExigenciaPedida.chave`).
   * É por aqui que a avaliação da API traz de volta o que foi enviado.
   */
  readonly arquivosEnviados = input<readonly ArquivoEnviado[]>([]);
  /**
   * A situação de cada exigência, pela chave dela, como a avaliação da API a devolve; sem
   * entrada, a tela não afirma se a exigência está atendida.
   */
  readonly situacoes = input<Readonly<Partial<Record<string, SituacaoDaExigencia>>>>({});
  /** Há documento obrigatório em verificação: o aviso diz que é preciso esperar o resultado. */
  readonly aguardaVerificacao = input(false);
  readonly avisoDaVerificacao = input(AGUARDE_A_VERIFICACAO);
  /** Enviar arquivo vale enquanto não há gravação em curso. */
  readonly podeEnviar = input(true);
  /**
   * As ocorrências de grupo que a inscrição gravada já tem. Antes do primeiro envio, a API só aceita
   * arquivo de uma delas. Nulo, toda ocorrência vale.
   */
  readonly ocorrenciasGravadas = input<ReadonlySet<string> | null>(null);
  /**
   * O formulário já foi enviado e não há mais rascunho: a API recebe o arquivo da ocorrência nova
   * pela chave dela, e ele só vale no reenvio.
   */
  readonly formularioJaEnviado = input(false);

  /** As recusas do servidor; a de uma exigência aparece junto do envio dela. */
  readonly errosDoServidor = input<readonly ErroDoServidor[]>([]);

  /** O que se pode mudar; sem ela, todo documento segue o que a API permite. */
  readonly permissao = input<PermissaoDeEdicao | null>(null);

  /** O pedido que trouxe a pessoa; aparece no cartão em que o arquivo se troca. */
  readonly pedidoDeCorrecao = input<PedidoDeCorrecao | null>(null);

  /** O prefixo dos ids: dois formulários montados na mesma página não repetem id. */
  readonly idBase = input<string>('inscricao');

  /** O candidato escolheu a pergunta pendente: leva a ela. */
  readonly irAoCampo = output<string>();
  readonly tentarDeNovo = output<void>();

  /** O primeiro nível da estrutura de regras, com os documentos seguidos numa lista só. */
  protected readonly trechos = computed(() => agruparDocumentosConsecutivos(this.regras() ?? []));

  protected readonly SEM_ARQUIVOS: readonly ArquivoEnviado[] = [];

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly exigidasPorChave = computed(
    () => new Map(exigenciasPedidas(this.regras() ?? []).map((e) => [e.chave, e])),
  );

  /** Os arquivos já registrados, agrupados pela exigência e ocorrência a que pertencem. */
  protected readonly arquivosPorExigencia = computed(() => {
    const porChave = new Map<string, ArquivoEnviado[]>();
    for (const arquivo of this.arquivosEnviados()) {
      porChave.set(arquivo.chave, [...(porChave.get(arquivo.chave) ?? []), arquivo]);
    }
    return porChave;
  });

  private readonly cartaoPedido = computed(() => {
    const pedido = this.pedidoDeCorrecao();
    return pedido ? cartaoDoDocumento(pedido.campo, this.exigidasPorChave()) : null;
  });

  protected pedidoNoCartao(exigida: ExigenciaPedida): PedidoDeCorrecao | null {
    return this.campo(exigida) === this.cartaoPedido() ? this.pedidoDeCorrecao() : null;
  }

  protected campo(exigida: { exigenciaId: string; ocorrenciaId: string | null }): string {
    return campoDaExigencia(exigida.exigenciaId, exigida.ocorrenciaId);
  }

  protected erroDe(exigida: { exigenciaId: string; ocorrenciaId: string | null }): string | null {
    return mensagemDosErros(this.errosDoServidor(), this.campo(exigida));
  }

  protected somenteLeitura(exigida: ExigenciaPedida): boolean {
    const permissao = this.permissao();
    return comOMesmoArquivo(exigida, this.exigidasPorChave()).every(
      (outra) => permissao?.motivoDaLeitura(this.campo(outra)) != null,
    );
  }

  protected correcaoPedida(exigida: ExigenciaPedida): boolean {
    const permissao = this.permissao();
    return comOMesmoArquivo(exigida, this.exigidasPorChave()).some((outra) =>
      permissao?.foiPedido(this.campo(outra)),
    );
  }

  protected idDaCorrecao(exigida: ExigenciaPedida): string {
    return `${this.idBase()}-correcao-${exigida.chave}`;
  }

  protected gravada(ocorrenciaId: string | null): boolean {
    const gravadas = this.ocorrenciasGravadas();
    return ocorrenciaId === null || gravadas === null || gravadas.has(ocorrenciaId);
  }

  protected pedeRascunho(ocorrenciaId: string | null): boolean {
    return !this.gravada(ocorrenciaId) && !this.formularioJaEnviado();
  }

  protected queRecebe(exigida: ExigenciaPedida): ExigenciaPedida | undefined {
    return queRecebeOArquivo(exigida, this.exigidasPorChave());
  }

  protected irAoDocumento(exigida: ExigenciaPedida): void {
    focarOCartao(this.elemento.nativeElement, this.campo(exigida));
  }

  protected texto(grupo: GrupoDeDocumentos): string {
    return textoDoGrupo(grupo);
  }
}
