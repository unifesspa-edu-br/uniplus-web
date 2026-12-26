import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
} from '@angular/core';

import { AlertComponent, RecolhivelComponent, TagComponent } from '@uniplus/shared-ui/components';
import type { DocumentosPorPessoa } from './documentos-por-pessoa';
import type { ContagemDosObrigatorios } from './documentos-que-faltam';
import { GruposPorPessoa } from './grupos-por-pessoa';
import { EnvioDoDocumentoComponent } from './envio-do-documento';
import { type PedidoDeCorrecao, PedidoDeCorrecaoComponent } from './pedido-de-correcao';
import {
  type ArquivoEnviado,
  campoDaExigencia,
  type EnvioDeDocumentos,
  type SituacaoDaExigencia,
} from './envio-de-documentos';
import { EstruturaDosDocumentosComponent } from './estrutura-dos-documentos';
import { type ErroDoServidor, mensagemDosErros } from './formulario-do-candidato.model';
import {
  cartaoDoDocumento,
  comOMesmoArquivo,
  dentroDeGrupoFechado,
  exigidasDe,
  focarOCartao,
  queRecebeOArquivo,
  soParaLeitura,
  tituloDoCartao,
} from './documento-que-recebe';
import { AGUARDE_A_VERIFICACAO } from './documentos-avaliados';
import {
  type DocumentoNaTela,
  type ExigenciaPedida,
  type ItemDeComprovacao,
} from './regras-de-documentos';
import { recusasSemEnvio } from './recusas-sem-envio';
import { SituacaoPorPessoaComponent } from './situacao-por-pessoa';
import type { AvaliacaoNaTela, PendenciaDaAvaliacao } from './modalidades-avaliadas';
import type { PermissaoDeEdicao } from './permissao-de-edicao';

/**
 * Os documentos que o edital pede nesta fase diante das respostas dadas até agora, como a API os calcula
 * (ADR-0143): o que já é exigido, o que pode ser exigido conforme as respostas que faltam, e as escolhas
 * entre alternativas, em listas contida em outras com nome. Leva às perguntas que decidem os que ainda podem ser
 * exigidos.
 */
@Component({
  selector: 'insc-documentos-da-inscricao',
  standalone: true,
  imports: [
    AlertComponent,
    EnvioDoDocumentoComponent,
    EstruturaDosDocumentosComponent,
    PedidoDeCorrecaoComponent,
    RecolhivelComponent,
    SituacaoPorPessoaComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-busy]': 'avaliacao().calculando' },
  styles: `
    .documentos-da-inscricao,
    .documentos-da-inscricao__da-pessoa {
      display: grid;
      gap: var(--space-3);
      max-width: 68ch;
      overflow-wrap: anywhere;
    }
    .documentos-da-inscricao__aviso {
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
    .documentos-da-inscricao p {
      margin: 0;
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
        @if (documento.situacaoPorPessoa) {
          <insc-situacao-por-pessoa [exigidas]="documento.exigidas" [situacoes]="situacoes()" />
        }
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
          } @else if (temEnvio(exigida)) {
            <insc-envio-do-documento
              [attr.data-campo]="campo(exigida)"
              [erroDoServidor]="erroDe(exigida)"
              [alvo]="{
                chave: exigida.chave,
                exigenciaId: exigida.exigenciaId,
                ocorrenciaId: exigida.ocorrenciaId,
                nome: exigida.texto,
              }"
              [obrigatorio]="documento.obrigatorio && !documento.lugarNaEscolha"
              [formatos]="documento.formatos"
              [tamanhoMaximoBytes]="documento.tamanhoMaximoBytes"
              [quantidadeMinima]="documento.quantidadeMinima"
              [envio]="envio"
              [arquivos]="arquivosPorExigencia().get(exigida.chave) ?? SEM_ARQUIVOS"
              [podeEnviar]="
                podeEnviar() && exigida.acoes.podeEnviarArquivo && !somenteLeitura(exigida)
              "
              [somenteLeitura]="somenteLeitura(exigida)"
              [correcaoPedida]="correcaoPedida(exigida)"
              [soValeNoReenvio]="!gravada(exigida.ocorrenciaId)"
            />
          }
        }
        @for (recusa of semEnvio(documento); track recusa.campo) {
          <p class="field__error" [attr.data-campo]="recusa.campo" tabindex="-1">
            {{ recusa.mensagem }}
          </p>
        }
      }
    </ng-template>

    <div class="documentos-da-inscricao">
      @if (regras()) {
        @if (foraDosGrupos().length > 0 || gruposPorPessoa.grupos().length === 0) {
          <insc-estrutura-dos-documentos
            [regras]="foraDosGrupos()"
            [acao]="envioDeDocumentos() ? envioDoDocumento : null"
            [semDocumentos]="semDocumentos()"
            [idBase]="idBase()"
          />
        }
        @for (grupo of gruposPorPessoa.grupos(); track grupo.ocorrenciaId) {
          <ui-recolhivel
            [titulo]="grupo.titulo"
            [nivel]="4"
            [aberto]="gruposPorPessoa.aberto(grupo.ocorrenciaId)"
            (abertoChange)="gruposPorPessoa.escolher(grupo.ocorrenciaId, $event)"
          >
            <div class="documentos-da-inscricao__da-pessoa">
              @if (aviso(); as texto) {
                <ui-alert variant="warning" [dynamic]="false">
                  <span class="formulario-candidato__aviso">{{ texto }}</span>
                </ui-alert>
              }
              <insc-estrutura-dos-documentos
                [regras]="grupo.regras"
                [acao]="envioDeDocumentos() ? envioDoDocumento : null"
                [semDocumentos]="semDocumentos()"
                [idBase]="idBase()"
                [nivelDoNome]="5"
              />
            </div>
          </ui-recolhivel>
        }
      } @else {
        <p>Os documentos exigidos nesta fase são calculados a partir das respostas dadas.</p>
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
  /** Os mesmos documentos separados por pessoa; nulo, a lista é uma só. */
  readonly porPessoa = input<DocumentosPorPessoa | null>(null);
  /** Os obrigatórios de cada pessoa, pela ocorrência dela; vazia na tela que não envia arquivo. */
  readonly contagemPorPessoa = input<ReadonlyMap<string, ContagemDosObrigatorios>>(new Map());
  /** O aviso da página, que se repete no grupo de cada pessoa. */
  readonly aviso = input<string | null>(null);
  /** O documento a que se pediu para ir: o grupo que o tem abre. */
  readonly documentoProcurado = input<{ readonly campo: string } | null>(null);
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

  protected readonly SEM_ARQUIVOS: readonly ArquivoEnviado[] = [];

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly exigidasPorChave = computed(() => exigidasDe(this.regras() ?? []));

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

  protected readonly foraDosGrupos = computed(
    () => this.porPessoa()?.semPessoa ?? this.regras() ?? [],
  );
  protected readonly gruposPorPessoa = new GruposPorPessoa({
    porPessoa: this.porPessoa,
    contagemPorPessoa: this.contagemPorPessoa,
    errosDoServidor: this.errosDoServidor,
    documentoProcurado: this.documentoProcurado,
    pedeCorrecao: (exigida) =>
      this.correcaoPedida(exigida) || this.pedidoNoCartao(exigida) !== null,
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

  protected semEnvio(documento: DocumentoNaTela): readonly ErroDoServidor[] {
    const comEnvio = documento.exigidas.filter((e) => this.temEnvio(e)).map((e) => this.campo(e));
    return recusasSemEnvio(this.errosDoServidor(), documento, comEnvio);
  }

  /** A exigência tem o próprio campo de envio no cartão. */
  protected temEnvio(exigida: ExigenciaPedida): boolean {
    return (
      !exigida.exigenciaDeEnvioId && exigida.enviavel && !this.pedeRascunho(exigida.ocorrenciaId)
    );
  }

  protected somenteLeitura(exigida: ExigenciaPedida): boolean {
    return soParaLeitura(exigida, this.exigidasPorChave(), this.permissao());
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
    const campo = this.campo(exigida);
    const raiz = this.elemento.nativeElement;
    const focar = (): void => focarOCartao(raiz, campo);
    if (!dentroDeGrupoFechado(tituloDoCartao(raiz, campo))) {
      focar();
      return;
    }
    this.gruposPorPessoa.abrirOQueTem(campo);
    afterNextRender(focar, { injector: this.injector });
  }
}
