import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';

import { ProblemI18nService } from '@uniplus/shared-core/http';
import { idsDeDescricao } from '@uniplus/shared-utils';
import {
  type ArquivoEmEnvio,
  ConfirmDialogComponent,
  type RecusaDoCampo,
  FileUploadComponent,
} from '@uniplus/shared-ui/components';
import { TagComponent } from '@uniplus/shared-ui/components';
import type { DocumentoExigido } from '../lista-de-documentos/lista-de-documentos';
import {
  type AlvoDoEnvio,
  type ArquivoEnviado,
  type EnvioDeDocumentos,
  type SituacaoDaExigencia,
  detalheDoArquivoEnviado,
  regrasDoArquivo,
} from './envio-de-documentos';

/** O arquivo ainda em envio não tem posição: a API a dá ao registrá-lo. */
const NOME_DO_ARQUIVO_EM_ENVIO = 'Arquivo em envio';

const SO_VALE_NO_REENVIO = 'só vale depois que você enviar a inscrição de novo.';

let proximoId = 0;

/**
 * A avaliação vem depois do envio e traz o resultado da verificação, na ordem em que a API a devolve: ela
 * prevalece sobre o que o envio guardou ao confirmar, mas não conhece, enquanto não verificado, o tamanho.
 * O que o envio confirmou e a avaliação ainda não trouxe vem em seguida.
 */
function arquivosConfirmados(
  avaliados: readonly ArquivoEnviado[],
  confirmadosPeloEnvio: ReadonlyMap<string, ArquivoEnviado>,
): ArquivoEnviado[] {
  const doServidor = new Map<string, ArquivoEnviado>();
  for (const arquivo of avaliados) {
    const confirmado = confirmadosPeloEnvio.get(arquivo.arquivoId);
    doServidor.set(arquivo.arquivoId, daAvaliacaoSobreOEnvio(arquivo, confirmado));
  }
  for (const [id, arquivo] of confirmadosPeloEnvio)
    if (!doServidor.has(id)) doServidor.set(id, arquivo);
  return [...doServidor.values()];
}

function novoArquivoEmEnvio(id: string, arquivo: File): ArquivoEmEnvio {
  return {
    id,
    nome: NOME_DO_ARQUIVO_EM_ENVIO,
    tamanhoBytes: arquivo.size,
    fase: 'iniciando',
    progresso: 0,
  };
}

/**
 * O envio dos arquivos de UMA exigência de documento: escolher por teclado ou arrastando, acompanhar o
 * progresso, ver o que foi enviado e remover conforme as ações informadas pela API. A tela não fala com a API:
 * o `EnvioDeDocumentos` de quem hospeda faz o caminho até o armazenamento.
 */
@Component({
  selector: 'insc-envio-do-documento',
  standalone: true,
  imports: [ConfirmDialogComponent, FileUploadComponent, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .envio-do-documento {
      display: grid;
      gap: var(--space-2);
      margin-block-start: var(--space-2);
    }
    .envio-do-documento__cabeca {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .envio-do-documento__cabeca p,
    .envio-do-documento__dica {
      margin: 0;
    }
    .envio-do-documento__dica {
      color: var(--text-secondary);
      font-size: var(--text-sm);
    }
  `,
  template: `
    <div class="envio-do-documento">
      <div class="envio-do-documento__cabeca">
        @if (situacao(); as situacao) {
          <ui-tag [variant]="situacao.variante">
            {{ situacao.rotulo }}
          </ui-tag>
        }
        @if (quantidadeMinima() > 1) {
          <p class="envio-do-documento__dica" [attr.id]="idDaDica">
            Envie {{ quantidadeMinima() }} arquivos para este documento.
          </p>
        }
        @if (soValeNoReenvio()) {
          <p
            class="envio-do-documento__dica"
            [class.sr-only]="avisoJaEstaNaLista()"
            [attr.id]="idDoAviso"
          >
            {{ avisoDoReenvio }}
          </p>
        }
      </div>
      <ui-file-upload
        [isRequired]="obrigatorio()"
        [fieldLabel]="'Enviar ' + alvo().nome"
        [nomeDaLista]="alvo().nome"
        [itens]="itensDaLista()"
        [multiple]="true"
        [validarSoPelaExtensao]="true"
        [disabled]="!podeEnviar()"
        [acceptedFileTypes]="regras().extensoes"
        [allowedMimeTypes]="regras().tiposDeMidia"
        [acceptLabel]="regras().rotulosDosFormatos.join(', ')"
        [maxSizeMb]="regras().tamanhoMaximoMb"
        [descritoPor]="descricoes()"
        [permitirBaixar]="true"
        [mensagemExterna]="falhaAoBaixar() ?? erroDoServidor()"
        (arquivosEscolhidos)="enviarTodos($event)"
        (tentarDeNovo)="tentarDeNovo($event)"
        (itemRetirado)="retirar($event)"
        (itemBaixado)="baixar($event)"
      />
      @if (envio().avisoAntesDeRemover; as aviso) {
        <ui-confirm-dialog
          heading="Remover o arquivo?"
          [message]="aviso"
          confirmLabel="Remover arquivo"
          cancelLabel="Manter arquivo"
          confirmVariant="danger"
          [visible]="aConfirmar() !== null"
          (confirmed)="confirmarRemocao()"
          (cancelled)="aConfirmar.set(null)"
        />
      }
    </div>
  `,
})
export class EnvioDoDocumentoComponent {
  private readonly problemas = inject(ProblemI18nService);
  private destruido = false;
  protected readonly idDaDica = `envio-do-documento-dica-${++proximoId}`;
  protected readonly idDoAviso = `${this.idDaDica}-reenvio`;
  protected readonly avisoDoReenvio = `O arquivo ${SO_VALE_NO_REENVIO}`;

  /** A exigência a que os arquivos desta lista atendem. */
  readonly alvo = input.required<AlvoDoEnvio>();
  readonly obrigatorio = input(false);
  readonly formatos = input.required<DocumentoExigido['formatos']>();
  /** O limite de tamanho de cada arquivo, como a API o informa para a exigência. */
  readonly tamanhoMaximoBytes = input.required<number>();
  /** Quantas apresentações a exigência pede, no mínimo; acima de 1, a tela diz quantas enviar. */
  readonly quantidadeMinima = input(1, { transform: (v: number | null | undefined) => v ?? 1 });
  /** A recusa do servidor desta exigência, por exemplo o documento obrigatório que falta. */
  readonly erroDoServidor = input<string | null>(null);
  readonly envio = input.required<EnvioDeDocumentos>();
  /** Os arquivos que a API já registrou para esta exigência, além dos que o próprio envio confirmou. */
  readonly arquivos = input<readonly ArquivoEnviado[]>([]);
  /** Se a avaliação já disse que a exigência está atendida; nula, nada se afirma. */
  readonly situacao = input<SituacaoDaExigencia | null>(null);
  /** Enviar vale enquanto a inscrição não está sendo enviada, inclusive na correção de uma já enviada. */
  readonly podeEnviar = input(true);
  /** O arquivo é de uma ocorrência que o envio anterior não levou: a tela avisa antes de anexar. */
  readonly soValeNoReenvio = input(false);

  /** Com o arquivo novo mostrando isso na lista, o aviso do campo fica só na descrição dele. */
  protected readonly avisoJaEstaNaLista = computed(() =>
    this.itensDaLista().some((item) => item.fase === 'confirmadoNovo'),
  );

  protected readonly descricoes = computed(() =>
    idsDeDescricao(
      this.quantidadeMinima() > 1 ? this.idDaDica : null,
      this.soValeNoReenvio() ? this.idDoAviso : null,
    ),
  );

  protected readonly regras = computed(() =>
    regrasDoArquivo(this.formatos(), this.tamanhoMaximoBytes()),
  );

  /** Os arquivos em andamento ou com falha, que a API ainda não registrou. */
  private readonly emAndamento = signal<readonly ArquivoEmEnvio[]>([]);
  /** Remoções em curso ou concluídas que aguardam uma avaliação posterior. */
  private readonly removendo = linkedSignal<
    readonly ArquivoEnviado[],
    ReadonlyMap<string, readonly ArquivoEnviado[] | null>
  >({
    source: this.arquivos,
    computation: (arquivos, anterior) =>
      new Map(
        [...(anterior?.value ?? [])].filter(
          ([, avaliacao]) => avaliacao === null || avaliacao === arquivos,
        ),
      ),
  });
  /** O arquivo cuja remoção espera a confirmação da pessoa. */
  protected readonly aConfirmar = signal<string | null>(null);
  protected readonly falhaAoRemover = signal<ReadonlyMap<string, RecusaDoCampo>>(new Map());
  protected readonly falhaAoBaixar = signal<string | null>(null);
  /** Os arquivos cujo acesso está sendo pedido: um segundo clique não dispara outro download. */
  private readonly baixando = new Set<string>();
  /** Os bytes de cada arquivo em andamento, para a nova tentativa; não é estado da tela. */
  private readonly bytes = new Map<string, File>();
  private proximoLocal = 0;

  private readonly confirmadosPeloEnvio = computed(
    () =>
      new Map(
        this.envio()
          .arquivos()
          .filter((a) => a.chave === this.alvo().chave)
          .map((a) => [a.arquivoId, a]),
      ),
  );

  protected readonly itensDaLista = computed<readonly ArquivoEmEnvio[]>(() => {
    const doServidor = arquivosConfirmados(this.arquivos(), this.confirmadosPeloEnvio());
    const confirmados = doServidor.map((arquivo) => this.itemConfirmado(arquivo, this.removendo()));
    const locais = this.emAndamento().map((a) => ({
      ...a,
      podeTentarDeNovo: a.podeTentarDeNovo !== false && this.podeEnviar(),
    }));
    return [...confirmados, ...locais];
  });

  private itemConfirmado(
    arquivo: ArquivoEnviado,
    removendo: ReadonlyMap<string, readonly ArquivoEnviado[] | null>,
  ): ArquivoEmEnvio {
    return {
      id: arquivo.arquivoId,
      nome: arquivo.rotulo,
      detalhe: detalheDoArquivoEnviado(arquivo),
      recusa: this.falhaAoRemover().get(arquivo.arquivoId),
      ...faseDoArquivo(arquivo),
      progresso: 100,
      podeRetirar:
        arquivo.acoes.podeRemover && this.podeEnviar() && !removendo.has(arquivo.arquivoId),
    };
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destruido = true));
  }

  protected enviarTodos(arquivos: readonly File[]): void {
    this.falhaAoRemover.set(new Map());
    this.falhaAoBaixar.set(null);
    for (const arquivo of arquivos) {
      const id = `envio-${this.proximoLocal++}`;
      this.bytes.set(id, arquivo);
      this.emAndamento.update((lista) => [...lista, novoArquivoEmEnvio(id, arquivo)]);
      void this.enviar(id);
    }
  }

  protected tentarDeNovo(id: string): void {
    if (!this.podeEnviar()) return;
    this.falhaAoRemover.set(new Map());
    this.falhaAoBaixar.set(null);
    void this.enviar(id);
  }

  protected async baixar(id: string): Promise<void> {
    if (this.baixando.has(id)) return;
    this.baixando.add(id);
    this.falhaAoRemover.set(new Map());
    this.falhaAoBaixar.set(null);
    try {
      const desfecho = await this.envio().baixar(id);
      if (!this.destruido && !desfecho.ok)
        this.falhaAoBaixar.set(desfecho.mensagem || this.problemas.semResposta().title);
    } catch {
      if (!this.destruido) this.falhaAoBaixar.set(this.problemas.semResposta().title);
    } finally {
      this.baixando.delete(id);
    }
  }

  protected async retirar(id: string): Promise<void> {
    this.falhaAoRemover.set(new Map());
    this.falhaAoBaixar.set(null);
    if (this.emAndamento().some((a) => a.id === id)) {
      this.retirarLocal(id);
      return;
    }
    if (this.envio().avisoAntesDeRemover) this.aConfirmar.set(id);
    else await this.retirarConfirmado(id);
  }

  protected async confirmarRemocao(): Promise<void> {
    const id = this.aConfirmar();
    this.aConfirmar.set(null);
    if (id !== null) await this.retirarConfirmado(id);
  }

  private async retirarConfirmado(id: string): Promise<void> {
    if (this.removendo().has(id)) return;
    this.removendo.update((atual) => new Map(atual).set(id, null));
    const desfecho = await this.envio().remover(id);
    if (this.destruido) return;
    if (!desfecho.ok) {
      this.removendo.update(
        (atual) => new Map([...atual].filter(([arquivoId]) => arquivoId !== id)),
      );
      this.falhaAoRemover.update((atual) => new Map(atual).set(id, desfecho.recusa));
      return;
    }
    this.removendo.update((atual) => new Map(atual).set(id, this.arquivos()));
  }

  private retirarLocal(id: string): void {
    this.bytes.delete(id);
    this.emAndamento.update((lista) => lista.filter((a) => a.id !== id));
  }

  private async enviar(id: string): Promise<void> {
    const arquivo = this.bytes.get(id);
    if (arquivo === undefined) return;
    this.atualizar(id, { fase: 'iniciando', progresso: 0, mensagem: null });
    const desfecho = await this.envio().enviar(this.alvo(), arquivo, (fase, progresso) =>
      this.atualizar(id, { fase, progresso }),
    );
    if (!this.bytes.has(id)) {
      if (desfecho.ok) await this.descartar(desfecho.arquivo.arquivoId);
      return;
    }
    if (this.destruido) return;
    if (!desfecho.ok) this.registrarFalha(id, desfecho);
    else this.retirarLocal(id);
  }

  private registrarFalha(id: string, falha: { mensagem: string; podeTentarDeNovo: boolean }): void {
    this.atualizar(id, {
      fase: 'erro',
      mensagem: falha.mensagem,
      podeTentarDeNovo: falha.podeTentarDeNovo,
    });
  }

  /** Remove o arquivo que o candidato já tinha retirado quando o envio terminou. */
  private async descartar(arquivoId: string): Promise<void> {
    const desfecho = await this.envio().remover(arquivoId);
    if (!this.destruido && !desfecho.ok)
      this.falhaAoRemover.update((atual) => new Map(atual).set(arquivoId, desfecho.recusa));
  }

  private atualizar(id: string, alteracao: Partial<ArquivoEmEnvio>): void {
    this.emAndamento.update((lista) =>
      lista.map((a) => (a.id === id ? { ...a, ...alteracao } : a)),
    );
  }
}

/** O arquivo da avaliação, completado com o tamanho que o envio desta sessão já conhecia. */
function daAvaliacaoSobreOEnvio(
  daAvaliacao: ArquivoEnviado,
  doEnvio: ArquivoEnviado | undefined,
): ArquivoEnviado {
  if (doEnvio === undefined) return daAvaliacao;
  return {
    ...daAvaliacao,
    tamanhoBytes: daAvaliacao.tamanhoBytes ?? doEnvio.tamanhoBytes,
  };
}

/** A fase e o texto com que a lista mostra a situação da verificação do arquivo. */
type FaseDaVerificacao = Pick<ArquivoEmEnvio, 'fase' | 'mensagem' | 'podeTentarDeNovo'>;

const TEXTO_DA_RETIRADA_NA_CORRECAO =
  'Retirado: continua valendo até você enviar a inscrição de novo.';
const TEXTO_DO_ARQUIVO_NOVO = `Novo: ${SO_VALE_NO_REENVIO}`;

function faseDoArquivo(arquivo: ArquivoEnviado): FaseDaVerificacao {
  if (arquivo.retiradoNaCorrecaoPendente) {
    const fase = arquivo.situacao === 'VERIFICADO' ? 'confirmadoComAviso' : 'encerrado';
    return { fase, mensagem: TEXTO_DA_RETIRADA_NA_CORRECAO };
  }
  if (arquivo.daCorrecaoPendente && arquivo.situacao === 'VERIFICADO') {
    return { fase: 'confirmadoNovo', mensagem: TEXTO_DO_ARQUIVO_NOVO };
  }
  return faseDaVerificacao(arquivo);
}

function faseDaVerificacao(arquivo: ArquivoEnviado): FaseDaVerificacao {
  if (arquivo.situacao === 'VERIFICADO') return { fase: 'confirmado' };
  if (arquivo.situacao === 'PENDENTE') return { fase: 'iniciando' };
  switch (arquivo.situacao) {
    case 'EM_VERIFICACAO':
      return { fase: 'verificando', mensagem: arquivo.mensagem };
    case 'RECUSADO':
    case 'REENVIO_NECESSARIO':
      return { fase: 'erro', mensagem: arquivo.mensagem, podeTentarDeNovo: false };
    case 'SUBSTITUIDO':
      return { fase: 'encerrado', mensagem: 'O arquivo foi substituído por outro.' };
    case 'RETIRADO':
      return { fase: 'encerrado', mensagem: 'O arquivo foi retirado.' };
  }
}
