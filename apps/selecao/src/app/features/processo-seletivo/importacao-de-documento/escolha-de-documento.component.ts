import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { lerDocumentoEscolhido } from './leitura-do-documento-escolhido';
import { UltimaLeituraDeDocumento } from './ultima-leitura-de-documento';

@Component({
  selector: 'sel-escolha-de-documento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      class="btn btn--secondary btn--quebrar-linha"
      type="button"
      [disabled]="bloqueada()"
      [attr.aria-disabled]="indisponivel()"
      [attr.aria-describedby]="descricao()"
      (click)="abrir(arquivo)"
    >
      {{ rotulo() }}
    </button>
    <input
      #arquivo
      type="file"
      accept=".json,application/json"
      hidden
      (change)="escolher($event)"
    />
  `,
})
export class EscolhaDeDocumentoComponent {
  private readonly destruicao = inject(DestroyRef);
  private readonly leituras =
    inject(UltimaLeituraDeDocumento, { optional: true }) ?? new UltimaLeituraDeDocumento();
  readonly rotulo = input.required<string>();
  readonly bloqueada = input(false);
  readonly indisponivel = input(false);
  readonly descricao = input<string | null>(null);
  readonly iniciada = output<void>();
  readonly lido = output<string>();
  readonly arquivoRecusado = output<string>();

  protected abrir(arquivo: HTMLInputElement): void {
    if (!this.indisponivel()) arquivo.click();
  }

  protected async escolher(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    if (!arquivo || this.bloqueada() || this.indisponivel()) return;
    this.iniciada.emit();
    const aindaEhAUltima = this.leituras.iniciar();
    const leitura = await lerDocumentoEscolhido(arquivo);
    if (this.destruicao.destroyed || !aindaEhAUltima()) return;
    if (leitura.ok) this.lido.emit(leitura.texto);
    else this.arquivoRecusado.emit(leitura.mensagem);
  }
}
