import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { type ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import { FORMATOS_DO_MODELO, ORIENTACAO_UM_POR_FORMATO } from './regras-do-modelo-de-documento';
import {
  ModeloDocumentoEscolhaDeArquivoComponent,
  ModeloDocumentoLinhaDeArquivoComponent,
} from './modelo-documento-escolha-de-arquivo.component';
import { ModeloDocumentoLinhaDeEnvioComponent } from './modelo-documento-linha-de-envio.component';

@Component({
  selector: 'cfg-modelo-documento-area-de-arquivos-de-envio',
  imports: [
    ModeloDocumentoEscolhaDeArquivoComponent,
    ModeloDocumentoLinhaDeArquivoComponent,
    ModeloDocumentoLinhaDeEnvioComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-section form-drawer__campos" aria-labelledby="titulo-arquivos">
      <h2 class="form-section__title" id="titulo-arquivos">Arquivos do modelo</h2>
      <p class="field__hint" id="ajuda-arquivos">
        {{ orientacao }}
      </p>
      @if (!criado() || itens().length < quantidadeFormatos) {
        <cfg-modelo-documento-escolha-de-arquivo
          rotulo="Adicionar arquivo"
          [ocupado]="ocupado()"
          [obrigatorio]="true"
          descritoPor="ajuda-arquivos"
          [erro]="erro()"
          (escolher)="escolher.emit($event)"
          (recusar)="recusar.emit()"
        />
      }
      <div class="form-drawer__campos">
        @for (item of itens(); track item.id) {
          @if (arquivos().get(item.id); as arquivo) {
            <cfg-modelo-documento-linha-de-arquivo [arquivo]="arquivo" />
          }
          @if (criado() && (item.fase === 'encerrado' || item.fase === 'erro')) {
            <button
              type="button"
              class="btn btn--primary"
              [disabled]="ocupado()"
              (click)="repetir.emit(item.id)"
            >
              Enviar arquivo {{ item.id }}
            </button>
          }
          <cfg-modelo-documento-linha-de-envio [item]="item" (retirar)="retirar.emit($event)" />
        }
      </div>
    </section>
  `,
})
export class ModeloDocumentoAreaDeArquivosDeEnvioComponent {
  protected readonly quantidadeFormatos = FORMATOS_DO_MODELO.length;
  protected readonly orientacao = ORIENTACAO_UM_POR_FORMATO;
  readonly arquivos = input.required<ReadonlyMap<string, File>>();
  readonly itens = input.required<readonly ArquivoEmEnvio[]>();
  readonly erro = input<string | null>(null);
  readonly ocupado = input(false);
  readonly criado = input(false);
  readonly escolher = output<File>();
  readonly recusar = output<void>();
  readonly retirar = output<string>();
  readonly repetir = output<string>();
}
