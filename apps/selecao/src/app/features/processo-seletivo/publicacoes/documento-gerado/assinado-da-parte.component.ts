import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { paginaDoErro } from '@uniplus/shared-core/http';
import {
  StatusArquivoEnviadoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import {
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import type { EstadoDoAssinado } from './envio-do-assinado.service';
import { focarAoAparecer } from './foco-da-recusa';

@Component({
  selector: 'sel-assinado-da-parte',
  standalone: true,
  imports: [RecusaDoCampoComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinado-da-parte.component.html',
})
export class AssinadoDaParteComponent {
  private readonly avisoDaRecusa = viewChild<ElementRef<HTMLElement>>('avisoDaRecusa');
  private readonly campo = viewChild<ElementRef<HTMLElement>>('campo');
  constructor() {
    focarAoAparecer(this.avisoDaRecusa, this.campo);
  }
  readonly arquivo = input.required<ArquivoDoDocumentoDoResultadoDto>();
  readonly estado = input<EstadoDoAssinado>();
  readonly outraTransferencia = input(false);
  readonly downloadEmCurso = input(false);
  /** A conta pode abrir o conteúdo dos arquivos. */
  readonly podeAbrir = input(true);
  readonly idDoAndamento = input.required<string>();
  readonly enviar = output<File>();
  readonly repetirConfirmacao = output<void>();
  readonly descartarTentativa = output<void>();
  readonly abrir = output<void>();

  protected readonly escolhido = signal<File | null>(null);
  protected readonly erroDaEscolha = signal('');
  protected readonly id = computed(() => `assinado-${this.arquivo().id}`);
  protected readonly ocupado = computed(() => {
    const fase = this.estado()?.fase;
    return (
      this.outraTransferencia() ||
      fase === 'iniciando' ||
      fase === 'enviando' ||
      fase === 'confirmando'
    );
  });
  protected readonly impedimento = computed(() => {
    if (this.ocupado()) return 'Aguarde o término da transferência.';
    if (this.estado()?.confirmacaoIndefinida)
      return 'Repita a confirmação antes de enviar outro arquivo.';
    if (!this.escolhido()) return 'Escolha um arquivo PDF.';
    return null;
  });
  protected readonly recusas = computed(() => {
    const problema = this.estado()?.recusa;
    if (!problema) return [];
    const erros = problema.errors?.length
      ? problema.errors
      : [{ code: problema.code, message: problema.detail || problema.title }];
    return erros.map((erro) => ({
      codigo: erro.code,
      mensagem: erro.message,
      pagina: paginaDoErro(problema, erro.code),
    }));
  });
  protected readonly anterior = computed(() => {
    const { assinado, assinadoConfirmado } = this.arquivo();
    const codigo = assinado?.situacao.codigo;
    return (
      !!assinadoConfirmado &&
      assinado?.id !== assinadoConfirmado.id &&
      (codigo === StatusArquivoEnviadoCodigo.EM_VERIFICACAO ||
        codigo === StatusArquivoEnviadoCodigo.RECUSADO ||
        codigo === StatusArquivoEnviadoCodigo.REENVIO_NECESSARIO)
    );
  });
  protected readonly fases = {
    iniciando: 'Iniciando envio',
    enviando: 'Enviando arquivo',
    confirmando: 'Confirmando envio',
    verificando: 'Em verificação',
    confirmado: 'Recebido',
    erro: 'Envio não concluído',
  };

  protected escolher(campo: HTMLInputElement): void {
    const arquivo = campo.files?.item(0) ?? null;
    const invalido = arquivo !== null && !arquivo.name.toLowerCase().endsWith('.pdf');
    this.escolhido.set(invalido ? null : arquivo);
    this.erroDaEscolha.set(invalido ? 'Escolha um arquivo PDF.' : '');
  }

  protected enviarArquivo(): void {
    const arquivo = this.escolhido();
    if (arquivo && !this.impedimento()) this.enviar.emit(arquivo);
  }

  protected repetir(): void {
    if (!this.ocupado() && this.estado()?.confirmacaoIndefinida) this.repetirConfirmacao.emit();
  }

  protected descartar(): void {
    if (!this.ocupado() && this.estado()?.outroEnvioRegistrado) this.descartarTentativa.emit();
  }

  protected abrirAssinado(): void {
    if (!this.downloadEmCurso()) this.abrir.emit();
  }
}
