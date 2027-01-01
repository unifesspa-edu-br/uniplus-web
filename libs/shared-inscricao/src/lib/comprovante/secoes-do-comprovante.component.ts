import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SecaoDoComprovanteDto } from '@uniplus/shared-data/selecao';
import { blocosDaSecao } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import { SecaoDeDocumentoComponent } from '@uniplus/shared-ui/components';
import { ItensDoComprovanteComponent } from './itens-do-comprovante.component';

@Component({
  selector: 'insc-secoes-do-comprovante',
  standalone: true,
  imports: [ItensDoComprovanteComponent, SecaoDeDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'documento__fragmento' },
  template: `
    @for (secao of secoesEmBlocos(); track $index) {
      <ui-secao-de-documento
        [titulo]="secao.titulo ?? 'Outras informações'"
        [nivel]="3"
        quebraDePagina="permitida"
      >
        @for (bloco of secao.blocos; track $index) {
          @if (bloco.tipo === 'perguntas') {
            <insc-itens-do-comprovante
              [itens]="bloco.itens"
              [seVazio]="seVazio()"
              [preservarLinhas]="preservarLinhas()"
            />
          } @else {
            <ui-secao-de-documento
              role="group"
              [attr.aria-label]="bloco.grupo.rotulo"
              [titulo]="bloco.grupo.rotulo"
              [nivel]="4"
              largura="inteira"
            >
              @for (ocorrencia of bloco.grupo.ocorrencias; track ocorrencia.id) {
                <ui-secao-de-documento [titulo]="ocorrencia.titulo" [nivel]="5">
                  <insc-itens-do-comprovante
                    [itens]="ocorrencia.itens"
                    [colunas]="1"
                    [seVazio]="seVazio()"
                    [preservarLinhas]="preservarLinhas()"
                  />
                </ui-secao-de-documento>
              }
            </ui-secao-de-documento>
          }
        }
      </ui-secao-de-documento>
    }
  `,
  styles: `
    ui-secao-de-documento + insc-itens-do-comprovante {
      padding-block-start: var(--space-3);
      border-block-start: 1px solid var(--border-subtle);
    }
  `,
})
export class SecoesDoComprovanteComponent {
  readonly secoes = input.required<readonly SecaoDoComprovanteDto[]>();
  readonly seVazio = input('Não informado');
  readonly preservarLinhas = input(false);

  protected readonly secoesEmBlocos = computed(() =>
    this.secoes().map((secao) => ({ titulo: secao.titulo, blocos: blocosDaSecao(secao) })),
  );
}
