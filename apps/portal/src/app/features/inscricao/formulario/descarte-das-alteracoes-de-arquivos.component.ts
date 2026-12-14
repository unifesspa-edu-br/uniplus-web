import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { DescarteDasAlteracoesDeArquivos } from './descarte-das-alteracoes-de-arquivos';

let proximoDescarte = 0;

@Component({
  selector: 'ptl-descarte-das-alteracoes-de-arquivos',
  standalone: true,
  imports: [ConfirmDialogComponent],
  providers: [DescarteDasAlteracoesDeArquivos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './descarte-das-alteracoes-de-arquivos.component.html',
  styleUrl: './descarte-das-alteracoes-de-arquivos.component.css',
})
export class DescarteDasAlteracoesDeArquivosComponent {
  protected readonly descarte = inject(DescarteDasAlteracoesDeArquivos);
  protected readonly aberta = signal(false);
  protected readonly avisoDeEsperaId = `descarte-aviso-de-espera-${++proximoDescarte}`;
  readonly descartadas = output<void>();

  protected abrir(): void {
    if (!this.descarte.ocupado() && !this.descarte.indisponivel()) this.aberta.set(true);
  }

  protected async confirmar(): Promise<void> {
    this.aberta.set(false);
    if (await this.descarte.descartar()) this.descartadas.emit();
  }
}
