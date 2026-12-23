import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { ArquivoDoDocumentoDto, LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

import { AGUARDE_ARQUIVO, AGUARDE_OUTRO_ARQUIVO } from '../../inscricoes/textos-da-abertura';
import { AberturaDoArquivo } from './abertura-do-arquivo';

/** De que cadastro são os arquivos em tela. */
export interface CadastroDosArquivos {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
}

let semente = 0;

@Component({
  selector: 'sel-arquivos-do-documento',
  standalone: true,
  imports: [AlertComponent, IndisponivelPeloMotivoDirective, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (arquivos().length > 0) {
      <ul class="u-list" [attr.aria-label]="'Arquivos de ' + documento()">
        @for (arquivo of arquivos(); track arquivo.arquivoId) {
          <li>
            <span
              >{{ arquivo.rotulo }} ({{ arquivo.formato.rotulo }},
              {{ tamanho(arquivo.tamanhoBytes) }})</span
            >
            <button
              #botaoDeAbrir
              type="button"
              class="btn btn--secondary btn--sm"
              [attr.aria-label]="
                'Abrir ' + arquivo.rotulo + ' de ' + documento() + ' (abre em nova aba)'
              "
              [attr.aria-busy]="abertura.abrindo() === arquivo.arquivoId ? 'true' : null"
              [uiIndisponivelPeloMotivo]="motivo() === null ? null : idDoMotivo"
              (click)="abrir(arquivo.arquivoId)"
            >
              @if (abertura.abrindo() === arquivo.arquivoId) {
                <ui-spinner spinnerSize="sm" [decorativo]="true" />
              }
              Abrir
            </button>
            @if (abertura.recusa(); as recusa) {
              @if (recusa.arquivoId === arquivo.arquivoId) {
                <ui-alert variant="danger">
                  {{ recusa.mensagem }}
                  @if (recusa.podeTentarDeNovo) {
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      (click)="botaoDeAbrir.focus(); abrir(arquivo.arquivoId)"
                    >
                      Tentar de novo
                    </button>
                  }
                </ui-alert>
              }
            }
          </li>
        }
      </ul>
      @if (motivo(); as texto) {
        <p class="field__hint" [id]="idDoMotivo">{{ texto }}</p>
      }
    }
  `,
})
export class ArquivosDoDocumentoComponent {
  readonly cadastro = input.required<CadastroDosArquivos>();
  readonly documento = input.required<string>();
  readonly arquivos = input.required<readonly ArquivoDoDocumentoDto[]>();
  protected readonly abertura = inject(AberturaDoArquivo);
  protected readonly idDoMotivo = `sel-arquivos-motivo-${++semente}`;
  protected readonly tamanho = formatarTamanhoDeArquivo;

  /** Por que os botões desta lista não podem ser usados agora; nulo quando podem. */
  protected motivo(): string | null {
    const abrindo = this.abertura.abrindo();
    if (abrindo === null) return null;
    const desteDocumento = this.arquivos().some((arquivo) => arquivo.arquivoId === abrindo);
    return desteDocumento ? AGUARDE_ARQUIVO : AGUARDE_OUTRO_ARQUIVO;
  }

  protected abrir(arquivoId: string): void {
    if (this.abertura.abrindo() !== null) return;
    void this.abertura.abrir({ ...this.cadastro(), arquivoId });
  }
}
