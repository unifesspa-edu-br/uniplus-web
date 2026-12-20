import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { CondicaoDeDadoComponent } from './condicao-de-dado';
import {
  clausulasDe,
  comClausulaEm,
  comCondicaoEm,
  comCondicaoTrocadaEm,
  semClausulaEm,
  semCondicaoEm,
  type CondicaoEmClausula,
} from './condicoes/condicoes-em-clausulas';
import { type DadoEscolhivel } from './condicoes/dados-escolhiveis';
import { type CondicaoDeDado } from './condicoes/valor-da-condicao';
import { TEXTO_SEM_DADO_ESCOLHIVEL } from './texto-sem-dado-escolhivel';

/**
 * O editor de um predicado sobre dados do candidato em forma normal disjuntiva.
 *
 * As condições de uma mesma alternativa valem JUNTAS; alternativas diferentes são caminhos
 * independentes pelos quais o predicado passa a valer. É o que escreve "homem maior de
 * dezoito, salvo indígena" sem precisar de uma segunda regra.
 *
 * O componente não guarda estado: recebe a lista de condições e devolve a lista inteira a
 * cada mudança, já renumerada. `dadoDoControleExterno` é o dado que outro controle da tela escreve
 * (a modalidade, no gatilho de documentos): o editor não o mostra, e o leva para toda
 * alternativa nova, porque a condição vale para o predicado inteiro.
 *
 * Acessibilidade: o conjunto é um `fieldset` com legenda; cada alternativa é um grupo
 * nomeado quando há mais de uma; os rótulos, a navegação por teclado e o anúncio do que a
 * condição alcança e do erro vêm de `insc-condicao-de-dado`.
 */
@Component({
  selector: 'insc-editor-de-condicoes',
  standalone: true,
  imports: [CondicaoDeDadoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'editor-de-condicoes' },
  template: `
    <fieldset class="editor-condicoes" [attr.aria-describedby]="motivoDaParada()">
      <legend class="label">{{ legenda() }}</legend>

      @if (semDadoEscolhivel()) {
        <p class="field__hint" [id]="idDoSemDado()">
          {{ dados().length === 0 ? textoSemDados() : textoSemDadoEscolhivel }}
        </p>
      }

      @for (clausula of clausulas(); track clausula.numero) {
        @if (!$first) {
          <p class="editor-condicoes__ou">ou, alternativamente</p>
        }

        <div
          class="editor-condicoes__clausula"
          role="group"
          [attr.aria-label]="clausulas().length > 1 ? 'Alternativa ' + ($index + 1) : null"
        >
          <!-- Um só item: recria as condições a cada remoção, para cada uma recalcular o dado guardado. -->
          @for (remocoes of [remocoesFeitas()]; track remocoes) {
            @for (posicionada of clausula.condicoes; track posicionada.indice) {
              <div class="editor-condicoes__condicao">
                <insc-condicao-de-dado
                  [condicao]="posicionada.condicao"
                  [dados]="dados()"
                  [idBase]="idBase() + '-' + posicionada.indice"
                  [disabled]="disabled()"
                  [rotuloDosValores]="rotuloDosValores()"
                  [erro]="erros()[posicionada.indice] ?? ''"
                  (condicaoChange)="trocar(posicionada.indice, $event)"
                >
                  <button
                    class="btn btn--tertiary btn--sm"
                    type="button"
                    [disabled]="desabilitadoSemMotivo()"
                    [attr.aria-disabled]="motivoDaParada() !== null || null"
                    [attr.aria-describedby]="motivoDaParada()"
                    [attr.aria-label]="'Remover a condição sobre ' + posicionada.condicao.dado"
                    (click)="removerCondicao(posicionada.indice)"
                  >
                    Remover condição
                  </button>
                </insc-condicao-de-dado>
              </div>
            }
          }

          <div class="editor-condicoes__acoes">
            <button
              class="btn btn--tertiary btn--sm"
              type="button"
              [disabled]="desabilitadoSemMotivo()"
              [attr.aria-disabled]="acrescentarIndisponivel() || null"
              [attr.aria-describedby]="descricaoDoAcrescentar()"
              (click)="acrescentarCondicao(clausula.numero)"
            >
              Acrescentar condição que também precisa valer
            </button>
            @if (clausulas().length > 1) {
              <button
                class="btn btn--tertiary btn--sm"
                type="button"
                [disabled]="desabilitadoSemMotivo()"
                [attr.aria-disabled]="motivoDaParada() !== null || null"
                [attr.aria-describedby]="motivoDaParada()"
                (click)="removerAlternativa(clausula.numero)"
              >
                Remover esta alternativa
              </button>
            }
          </div>
        </div>
      } @empty {
        <p class="field__hint">{{ textoSemCondicao() }}</p>
      }

      <button
        class="btn btn--tertiary btn--sm"
        type="button"
        [disabled]="desabilitadoSemMotivo()"
        [attr.aria-disabled]="acrescentarIndisponivel() || null"
        [attr.aria-describedby]="descricaoDoAcrescentar()"
        (click)="acrescentarAlternativa()"
      >
        Acrescentar alternativa
      </button>
    </fieldset>
  `,
})
export class EditorDeCondicoesComponent {
  protected readonly textoSemDadoEscolhivel = TEXTO_SEM_DADO_ESCOLHIVEL;
  /** Busca recalcular o dado guardado de cada condição após uma remoção, a partir dela mesma. */
  protected readonly remocoesFeitas = signal(0);

  /** Todas as condições do predicado, inclusive as do controle externo que o editor não mostra. */
  readonly condicoes = input.required<readonly CondicaoEmClausula[]>();
  readonly dados = input.required<readonly DadoEscolhivel[]>();
  /** Os dados que uma condição nova pode citar: o que aguarda a aprovação da proteção de dados só se mantém onde já está. */
  protected readonly disponiveis = computed(() =>
    this.dados().filter((dado) => dado.soSeMantemOndeJaCitado === undefined),
  );
  /** Prefixo dos ids dos controles — único na tela, para os rótulos apontarem para eles. */
  readonly idBase = input.required<string>();
  readonly disabled = input<boolean>(false);
  readonly idDoMotivo = input<string | null>(null);
  readonly legenda = input<string>('Condições');
  /** O dado que outro controle escreve; vazio quando não há controle externo. */
  readonly dadoDoControleExterno = input<string>('');
  readonly rotuloDosValores = input<string>('Valores que satisfazem a condição');
  readonly textoSemDados = input<string>(
    'O catálogo de dados do candidato não foi carregado. Recarregue a página para declarar condições.',
  );
  readonly textoSemCondicao = input<string>('Nenhuma condição declarada.');
  /** O que impede cada condição de ser gravada, pela posição dela em `condicoes`. */
  readonly erros = input<Readonly<Record<number, string | undefined>>>({});

  protected readonly motivoDaParada = computed(() => (this.disabled() ? this.idDoMotivo() : null));
  protected readonly desabilitadoSemMotivo = computed(
    () => this.disabled() && this.motivoDaParada() === null,
  );
  protected readonly idDoSemDado = computed(() => this.idBase() + '-sem-dado');
  protected readonly semDadoEscolhivel = computed(() => this.disponiveis().length === 0);
  protected readonly descricaoDoAcrescentar = computed(() =>
    idsDeDescricao(this.motivoDaParada(), this.semDadoEscolhivel() ? this.idDoSemDado() : null),
  );
  protected readonly acrescentarIndisponivel = computed(
    () => this.motivoDaParada() !== null || this.semDadoEscolhivel(),
  );

  readonly condicoesChange = output<readonly CondicaoEmClausula[]>();

  protected readonly clausulas = computed(() =>
    clausulasDe(this.condicoes(), this.dadoDoControleExterno()),
  );

  protected trocar(indice: number, nova: CondicaoDeDado): void {
    const atual = this.condicoes()[indice];
    if (atual === undefined) return;

    this.condicoesChange.emit(
      comCondicaoTrocadaEm(this.condicoes(), indice, { ...atual, ...nova }),
    );
  }

  /** Acrescenta uma condição à alternativa — ela precisa valer JUNTO com as outras de lá. */
  protected acrescentarCondicao(clausula: number): void {
    if (this.disabled()) return;
    const [primeiro] = this.disponiveis();
    if (primeiro === undefined) return;

    this.condicoesChange.emit(comCondicaoEm(this.condicoes(), clausula, primeiro));
  }

  /**
   * Acrescenta uma alternativa: o predicado passa a valer para quem satisfaz ESTA ou aquela
   * combinação.
   */
  protected acrescentarAlternativa(): void {
    if (this.disabled()) return;
    const [primeiro] = this.disponiveis();
    if (primeiro === undefined) return;

    this.condicoesChange.emit(
      comClausulaEm(this.condicoes(), primeiro, this.dadoDoControleExterno()),
    );
  }

  protected removerCondicao(indice: number): void {
    if (this.disabled()) return;
    this.remocoesFeitas.update((total) => total + 1);
    this.condicoesChange.emit(semCondicaoEm(this.condicoes(), indice));
  }

  protected removerAlternativa(numero: number): void {
    if (this.disabled()) return;
    this.remocoesFeitas.update((total) => total + 1);
    this.condicoesChange.emit(semClausulaEm(this.condicoes(), numero));
  }
}
