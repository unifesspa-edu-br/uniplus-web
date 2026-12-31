import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';

import type { PoliticaParaConfirmar } from './previstos-do-edital';

/**
 * A política de divulgação do certame que o resultado precisa seguir, com a confirmação de quem
 * publica. A confirmação é um controle do formulário que hospeda o componente.
 */
@Component({
  selector: 'sel-politica-de-divulgacao',
  imports: [ReactiveFormsModule],
  templateUrl: './politica-de-divulgacao.component.html',
  styleUrl: './politica-de-divulgacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    'aria-labelledby': 'pub-politica-titulo',
    '[attr.aria-describedby]': 'descritoPor()',
  },
})
export class PoliticaDeDivulgacaoComponent {
  readonly politica = input.required<PoliticaParaConfirmar>();
  readonly confirmacao = input.required<FormControl<boolean>>();
  readonly documento = input<DocumentoDoResultadoDto | null>(null);
  private readonly colunas = computed(() => {
    const arquivos = this.documento()?.arquivos ?? [];
    if (arquivos.some((arquivo) => arquivo.colunas === null)) return [];
    return arquivos.flatMap((arquivo) => arquivo.colunas ?? []);
  });
  readonly dadosDaLista = computed(() => [
    ...new Set(
      this.colunas()
        .filter((coluna) => coluna.identificaPessoa)
        .map((c) => c.cabecalho),
    ),
  ]);
  readonly colunasDoResultado = computed(() => [
    ...new Set(
      this.colunas()
        .filter((coluna) => !coluna.identificaPessoa)
        .map((c) => c.cabecalho),
    ),
  ]);
  /** A mensagem de erro da confirmação; `null` quando ela não tem erro a mostrar. */
  readonly erro = input<string | null>(null);
  /** O identificador do texto que descreve a seção enquanto a publicação corre. */
  readonly descritoPor = input<string | null>(null);
}
