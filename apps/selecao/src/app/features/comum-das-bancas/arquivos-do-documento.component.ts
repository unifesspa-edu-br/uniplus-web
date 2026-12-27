import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import {
  FormaDeEntregaDoArquivoCodigo,
  type FormaDeEntregaDoArquivo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

import { AGUARDE_ARQUIVO, AGUARDE_OUTRO_ARQUIVO } from '../inscricoes/textos-da-abertura';
import { AberturaDoArquivo } from './abertura-do-arquivo';

/** O que a lista mostra de um arquivo; o tamanho falta onde a API não o informa. */
export interface ArquivoNaBanca {
  readonly arquivoId: string;
  readonly rotulo: string;
  readonly formato?: { readonly codigo: string; readonly rotulo: string };
  readonly tamanhoBytes?: number | null;
}

/** Por que esperar, conforme o que foi pedido e se o arquivo é deste documento. */
const AGUARDE: Readonly<Record<FormaDeEntregaDoArquivo, readonly [string, string]>> = {
  [FormaDeEntregaDoArquivoCodigo.PARA_VER]: [AGUARDE_ARQUIVO, AGUARDE_OUTRO_ARQUIVO],
  [FormaDeEntregaDoArquivoCodigo.PARA_BAIXAR]: [
    'Aguarde: o download deste arquivo está sendo preparado.',
    'Aguarde o download do outro arquivo começar.',
  ],
};

const FORMATOS_QUE_O_NAVEGADOR_MOSTRA: ReadonlySet<string> = new Set(['PDF', 'JPEG', 'PNG']);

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
          <li #linha>
            <span
              >{{ arquivo.rotulo }}
              @if (arquivo.formato) {
                ({{ detalhe(arquivo) }})
              }
            </span>
            @if (mostraNoNavegador(arquivo.formato?.codigo)) {
              <button
                type="button"
                [attr.data-forma]="formas.PARA_VER"
                class="btn btn--secondary btn--sm"
                [attr.aria-label]="nome(formas.PARA_VER, arquivo.rotulo)"
                [attr.aria-busy]="emCurso(arquivo.arquivoId, formas.PARA_VER) ? 'true' : null"
                [uiIndisponivelPeloMotivo]="motivo() === null ? null : idDoMotivo"
                (click)="pedir(arquivo.arquivoId, formas.PARA_VER)"
              >
                @if (emCurso(arquivo.arquivoId, formas.PARA_VER)) {
                  <ui-spinner spinnerSize="sm" [decorativo]="true" />
                }
                Abrir
              </button>
            }
            <button
              type="button"
              [attr.data-forma]="formas.PARA_BAIXAR"
              class="btn btn--tertiary btn--sm"
              [attr.aria-label]="nome(formas.PARA_BAIXAR, arquivo.rotulo)"
              [attr.aria-busy]="emCurso(arquivo.arquivoId, formas.PARA_BAIXAR) ? 'true' : null"
              [uiIndisponivelPeloMotivo]="motivo() === null ? null : idDoMotivo"
              (click)="pedir(arquivo.arquivoId, formas.PARA_BAIXAR)"
            >
              @if (emCurso(arquivo.arquivoId, formas.PARA_BAIXAR)) {
                <ui-spinner spinnerSize="sm" [decorativo]="true" />
              }
              Baixar
            </button>
            @if (abertura.recusa(); as recusa) {
              @if (recusa.arquivoId === arquivo.arquivoId) {
                <ui-alert variant="danger">
                  {{ recusa.mensagem }}
                  @if (recusa.podeTentarDeNovo) {
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      (click)="tentarDeNovo(linha, arquivo.arquivoId, recusa.forma)"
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
  readonly documento = input.required<string>();
  readonly arquivos = input.required<readonly ArquivoNaBanca[]>();
  protected readonly abertura = inject(AberturaDoArquivo);
  protected readonly idDoMotivo = `sel-arquivos-motivo-${++semente}`;
  protected readonly formas = FormaDeEntregaDoArquivoCodigo;

  protected detalhe({ formato, tamanhoBytes }: ArquivoNaBanca): string {
    return `${formato?.rotulo ?? ''}, ${formatarTamanhoDeArquivo(tamanhoBytes ?? null)}`;
  }

  protected nome(forma: FormaDeEntregaDoArquivo, arquivo: string): string {
    const acao = forma === FormaDeEntregaDoArquivoCodigo.PARA_VER ? 'Abrir' : 'Baixar';
    return `${acao} ${arquivo} de ${this.documento()} (abre em nova aba)`;
  }

  protected emCurso(arquivoId: string, forma: FormaDeEntregaDoArquivo): boolean {
    const abrindo = this.abertura.abrindo();
    return abrindo !== null && abrindo.arquivoId === arquivoId && abrindo.forma === forma;
  }

  /** Por que os botões desta lista não podem ser usados agora; nulo quando podem. */
  protected motivo(): string | null {
    const abrindo = this.abertura.abrindo();
    if (abrindo === null) return null;
    const [deste, doOutro] = AGUARDE[abrindo.forma];
    const desteDocumento = this.arquivos().some(
      (arquivo) => arquivo.arquivoId === abrindo.arquivoId,
    );
    return desteDocumento ? deste : doOutro;
  }

  protected mostraNoNavegador(formato: string | null | undefined): boolean {
    return formato == null || FORMATOS_QUE_O_NAVEGADOR_MOSTRA.has(formato);
  }

  /** O alerta some com o novo pedido: o foco vai antes para o botão que o pediu. */
  protected tentarDeNovo(
    linha: HTMLElement,
    arquivoId: string,
    forma: FormaDeEntregaDoArquivo,
  ): void {
    linha.querySelector<HTMLButtonElement>(`[data-forma="${forma}"]`)?.focus();
    this.pedir(arquivoId, forma);
  }

  protected pedir(arquivoId: string, forma: FormaDeEntregaDoArquivo): void {
    if (this.abertura.abrindo() !== null) return;
    void this.abertura.abrir({ arquivoId, forma });
  }
}
