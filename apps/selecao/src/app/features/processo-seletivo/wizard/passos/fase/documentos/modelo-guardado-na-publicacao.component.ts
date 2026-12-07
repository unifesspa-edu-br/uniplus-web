import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';
import {
  ModelosGuardadosNaPublicacao,
  modeloGuardado,
} from './modelos-guardados-na-publicacao.service';

@Component({
  selector: 'sel-modelo-guardado-na-publicacao',
  imports: [FalhaDeLeituraComponent, IndicadorDaLeituraDirective, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    a {
      display: block;
      width: fit-content;
      min-height: var(--touch-min);
      overflow-wrap: anywhere;
    }
    a:focus-visible {
      outline: none;
      box-shadow: var(--focus-ring);
    }
  `,
  template: `
    <section
      aria-label="Modelo guardado na publicação"
      [attr.aria-busy]="dados.certame.isLoading() || null"
    >
      <strong tabindex="-1">Modelo para o candidato preencher</strong>
      <ui-falha-de-leitura
        titulo="Não foi possível consultar o modelo guardado na publicação"
        [leitura]="leitura"
      />
      @if (!dados.store.processoForaDeRascunho()) {
        <p>
          A publicação ainda não foi confirmada. Recarregue o processo para ver o modelo guardado.
        </p>
      } @else if (dados.certame.isLoading()) {
        <div [uiIndicadorDaLeitura]="leitura">
          <ui-spinner spinnerSize="sm" [decorativo]="true" /> Consultando o modelo guardado na
          publicação…
        </div>
      } @else if (!leitura.visivel() && dados.certame.data()) {
        @if (modelo() === undefined) {
          <p>Não foi possível identificar o modelo guardado deste documento na publicação.</p>
        } @else if (modelo(); as guardado) {
          <p>{{ guardado.nome }}</p>
          @for (arquivo of guardado.arquivos; track $index) {
            <a [href]="arquivo.urlDownload"
              >Baixar o modelo ({{ arquivo.formato.rotulo }},
              {{ tamanho(arquivo.tamanhoBytes) }})<span class="sr-only">
                de {{ nomeGravado() }}: {{ guardado.nome }}</span
              ></a
            >
          }
        } @else {
          <p>Sem modelo</p>
        }
      } @else if (!leitura.visivel() && !dados.store.remoteSnapshot()?.id) {
        <p>Não foi possível identificar o modelo guardado deste documento na publicação.</p>
      }
    </section>
  `,
})
export class ModeloGuardadoNaPublicacaoComponent {
  readonly nomeGravado = input.required<string | null>();
  protected readonly dados = inject(ModelosGuardadosNaPublicacao);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tamanho = formatarTamanhoDeArquivo;
  protected readonly modelo = computed(() =>
    modeloGuardado(this.dados.certame.data()?.documentosExigidos ?? [], this.nomeGravado()),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const problema = this.dados.certame.problem();
      if (problema) return this.problemI18n.resolve(problema).title;
      return this.dados.certame.error() ? this.problemI18n.semResposta().title : null;
    }),
    pendente: this.dados.certame.isLoading,
    recarregar: () => this.dados.certame.reload(),
    destino: () => this.host.nativeElement.querySelector('strong'),
  });
}
