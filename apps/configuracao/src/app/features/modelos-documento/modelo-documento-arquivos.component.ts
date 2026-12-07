import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ArquivoDoModeloDto, ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';
import { faseDaSituacaoDoArquivo } from '@uniplus/shared-core/http';
import {
  arquivosParaMostrar,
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
      <h2 class="form-section__title" id="arquivos-confirmados">Arquivos do modelo</h2>
      @if (!arquivosParaMostrar(modelo()).length) {
        <p>Nenhum arquivo.</p>
      }
      <ul class="uni-uploader__list">
        @for (arquivo of arquivosParaMostrar(modelo()); track arquivo.id) {
          <li class="uni-uploader__item">
            <div class="uni-uploader__item-body">
              {{ arquivo.formato.rotulo }}
              @if (arquivo.tamanhoBytes !== null) {
                — {{ tamanho(arquivo.tamanhoBytes) }}
              }
              @if (arquivo.confirmadoEm) {
                — confirmado em {{ arquivo.confirmadoEm | date: 'dd/MM/yyyy' }}
              }
              <span role="status">{{ arquivo.situacao.rotulo }} {{ arquivo.mensagem }}</span>
            </div>
            @if (fase(arquivo.situacao.codigo) === 'confirmado') {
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
            }
          </li>
        }
      </ul>
      @if (arquivosParaMostrar(modelo()).length && !podeRetirar(modelo())) {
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
  protected readonly arquivosParaMostrar = arquivosParaMostrar;
  protected readonly fase = faseDaSituacaoDoArquivo;
  protected readonly podeRetirar = podeRetirarArquivo;
  protected readonly orientacaoRetirar = ORIENTACAO_RETIRAR_ULTIMO;
  protected readonly orientacaoTrocar = ORIENTACAO_TROCAR_UNICO;
}
