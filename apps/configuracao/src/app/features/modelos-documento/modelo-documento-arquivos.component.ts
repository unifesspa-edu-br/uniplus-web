import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ArquivoDoModeloDto, ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';
import {
  ORIENTACAO_RETIRAR_ULTIMO,
  ORIENTACAO_TROCAR_UNICO,
  podeRetirarArquivo,
} from './regras-do-modelo-de-documento';

@Component({
  selector: 'cfg-modelo-documento-arquivos',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="form-section form-drawer__campos" aria-labelledby="arquivos-confirmados">
      <h2 class="form-section__title" id="arquivos-confirmados">Arquivos confirmados</h2>
      @if (!modelo().arquivos.length) {
        <p>Nenhum arquivo confirmado.</p>
      }
      <ul class="uni-uploader__list">
        @for (arquivo of modelo().arquivos; track arquivo.id) {
          <li class="uni-uploader__item">
            <div class="uni-uploader__item-body">
              {{ arquivo.formato.rotulo }} — {{ tamanho(arquivo.tamanhoBytes) }} — confirmado em
              {{ arquivo.confirmadoEm | date: 'dd/MM/yyyy' }}
            </div>
            <div class="uni-uploader__item-actions">
              <button
                type="button"
                class="btn btn--secondary"
                [attr.aria-label]="'Abrir arquivo ' + arquivo.formato.rotulo"
                (click)="abrir.emit(arquivo)"
              >
                Abrir
              </button>
              @if (podeRetirar(modelo())) {
                <button
                  type="button"
                  class="btn btn--secondary"
                  [attr.aria-label]="'Retirar arquivo ' + arquivo.formato.rotulo"
                  [disabled]="bloqueado()"
                  (click)="retirar.emit(arquivo)"
                >
                  Retirar
                </button>
              }
            </div>
          </li>
        }
      </ul>
      @if (modelo().arquivos.length && !podeRetirar(modelo())) {
        <p class="field__hint">{{ orientacaoRetirar }}</p>
        <p class="field__hint">{{ orientacaoTrocar }}</p>
      }
    </section>
  `,
})
export class ModeloDocumentoArquivosComponent {
  readonly modelo = input.required<ModeloDeDocumentoDto>();
  readonly bloqueado = input(false);
  readonly abrir = output<ArquivoDoModeloDto>();
  readonly retirar = output<ArquivoDoModeloDto>();
  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly podeRetirar = podeRetirarArquivo;
  protected readonly orientacaoRetirar = ORIENTACAO_RETIRAR_ULTIMO;
  protected readonly orientacaoTrocar = ORIENTACAO_TROCAR_UNICO;
}
