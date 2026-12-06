import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';
import { formatoDoArquivo } from './envio-de-arquivo-do-modelo.service';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { REGRAS_DO_ARQUIVO_DO_MODELO, ROTULO_DOS_FORMATOS } from './regras-do-modelo-de-documento';

@Component({
  selector: 'cfg-modelo-documento-escolha-de-arquivo',
  imports: [FileUploadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-file-upload
      [fieldLabel]="rotulo()"
      [acceptedFileTypes]="extensoes"
      [acceptLabel]="rotuloFormatos"
      [maxSizeMb]="limite"
      [validarSoPelaExtensao]="regras.soPelaExtensao"
      [itens]="[]"
      [disabled]="ocupado()"
      [isRequired]="obrigatorio()"
      [descritoPor]="descritoPor()"
      [mensagemExterna]="erro()"
      (arquivosEscolhidos)="escolher.emit($event[0])"
      (escolhaRecusada)="recusar.emit()"
    />
  `,
})
export class ModeloDocumentoEscolhaDeArquivoComponent {
  readonly rotulo = input.required<string>();
  readonly descritoPor = input.required<string>();
  readonly ocupado = input(false);
  readonly obrigatorio = input(false);
  readonly erro = input<string | null>(null);
  readonly escolher = output<File>();
  readonly recusar = output<void>();
  protected readonly regras = REGRAS_DO_ARQUIVO_DO_MODELO;
  protected readonly extensoes = this.regras.extensoesAceitas;
  protected readonly limite = this.regras.tamanhoMaximoMb;
  protected readonly rotuloFormatos = ROTULO_DOS_FORMATOS;
}

@Component({
  selector: 'cfg-modelo-documento-linha-de-arquivo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="uni-uploader__item-name">
    {{ arquivo().name }} — {{ formato(arquivo()) }} — {{ tamanho(arquivo().size) }}
  </p>`,
})
export class ModeloDocumentoLinhaDeArquivoComponent {
  readonly arquivo = input.required<File>();
  protected readonly formato = formatoDoArquivo;
  protected readonly tamanho = formatarTamanhoDeArquivo;
}
