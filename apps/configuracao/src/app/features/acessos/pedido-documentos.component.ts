import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { SituacaoDoAnexo, type PedidoDeConcessaoDto } from '@uniplus/shared-data/autorizacao';
import {
  FileUploadComponent,
  SpinnerComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

@Component({
  selector: 'cfg-pedido-documentos',
  standalone: true,
  imports: [FileUploadComponent, SpinnerComponent, DateBrPipe, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedido-documentos.component.html',
})
export class PedidoDocumentosComponent {
  readonly pedido = input.required<PedidoDeConcessaoDto>();
  readonly podeAnexar = input.required<boolean>();
  readonly anexando = input.required<boolean>();
  readonly erroDoAnexo = input.required<string | null>();
  readonly arquivoDoAnexo = input.required<File | null>();
  readonly abrir = output<string>();
  readonly arquivoSelecionado = output<File | null>();
  protected readonly SituacaoDoAnexo = SituacaoDoAnexo;
  protected readonly tentando = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      if (this.arquivoDoAnexo() !== null) return;
      if (this.host.nativeElement.contains(document.activeElement) && this.tentando()) {
        this.host.nativeElement.querySelector<HTMLElement>('#cfg-pedido-anexos')?.focus();
      }
      this.tentando.set(false);
    });
  }

  protected tentarDeNovo(): void {
    if (this.anexando()) return;
    this.tentando.set(true);
    this.arquivoSelecionado.emit(this.arquivoDoAnexo());
  }
}
