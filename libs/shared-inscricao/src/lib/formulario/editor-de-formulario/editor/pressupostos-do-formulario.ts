import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { ComboboxComponent } from '@uniplus/shared-ui/components';
import { aplicarEdicao } from '../edicao';
import { dadosEmGrupo } from '../dados-em-grupo';
import { focarDepois } from '../foco';
import { pressupostosParaAcrescentar } from '../modelo/catalogo-de-campos';
import { FINALIDADE_INSCRICAO } from '../modelo/constantes';
import { type ContextoDoEditor } from '../modelo/contexto-do-editor';
import {
  acrescentarPressuposto,
  conteudoSemOPressuposto,
  removerPressuposto,
} from '../modelo/pressupostos';
import { type ConteudoDoFormulario, type ResultadoDaEdicao } from '../modelo/tipos';

const SEM_DADO_QUE_CASE = 'Nenhum dado do candidato casa com o que você digitou.';

/**
 * Os dados que o candidato já respondeu num formulário anterior: as regras do formulário os citam
 * como se tivessem sido respondidos antes de tudo. O modelo os declara fora da inscrição. O processo
 * não os tem — cita os dados da inscrição —, e a seção só aparece nele se algum veio gravado, para
 * poder ser retirado.
 */
@Component({
  selector: 'insc-pressupostos-do-formulario',
  standalone: true,
  imports: [ComboboxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../anfitriao.css',
  template: `
    @if (aparece()) {
      <section
        class="editor-formulario__pagina"
        [attr.aria-labelledby]="idBase() + '-pressupostos'"
      >
        <h3 class="editor-formulario__titulo-pagina" [id]="idBase() + '-pressupostos'">
          Dados pressupostos
        </h3>
        <p class="field__hint">
          Dados que o candidato já respondeu num formulário anterior, como o de inscrição. As regras
          deste formulário podem citá-los como se tivessem sido respondidos antes de tudo.
        </p>
        @if (pressupostos().length > 0) {
          <ul class="editor-formulario__basicos">
            @for (dado of pressupostos(); track dado) {
              <li>
                {{ nomeDoDado(dado) }}
                <button
                  class="btn btn--tertiary btn--sm"
                  type="button"
                  [disabled]="contexto().disabled"
                  [attr.aria-label]="'Retirar o pressuposto ' + nomeDoDado(dado)"
                  (click)="retirar(dado)"
                >
                  Retirar
                </button>
              </li>
            }
          </ul>
        } @else {
          <p class="field__hint">Nenhum dado pressuposto.</p>
        }
        <div class="editor-formulario__acrescentar">
          <div class="field">
            <label class="field__label" [attr.for]="campo.campoId">Dado a pressupor</label>
            <ui-combobox
              #campo
              [id]="idBase() + '-pressuposto'"
              rotulo="Dados do candidato"
              placeholder="Escolha o dado do candidato"
              [textoSemResultado]="semDadoQueCase"
              [contagemVisivel]="false"
              [grupos]="grupos()"
              [value]="escolha()"
              [disabled]="contexto().disabled || possiveis().length === 0"
              (valueChange)="escolhido.set($event)"
            />
          </div>
          <button
            class="btn btn--secondary btn--sm"
            type="button"
            [disabled]="contexto().disabled || escolha() === ''"
            (click)="acrescentar()"
          >
            <i class="pi pi-plus" aria-hidden="true"></i> Acrescentar pressuposto
          </button>
        </div>
      </section>
    }
  `,
})
export class PressupostosDoFormularioComponent {
  private readonly injector = inject(Injector);

  readonly contexto = input.required<ContextoDoEditor>();

  readonly conteudoChange = output<ConteudoDoFormulario>();
  readonly anuncio = output<string>();

  protected readonly semDadoQueCase = SEM_DADO_QUE_CASE;
  protected readonly escolhido = signal('');

  protected readonly idBase = computed(() => this.contexto().idBase);
  protected readonly pressupostos = computed(() => this.contexto().conteudo.pressupostos ?? []);
  protected readonly aparece = computed(() => {
    const { dadosDaInscricao, finalidade } = this.contexto();
    const gravados = this.pressupostos().length > 0;
    return dadosDaInscricao === null ? finalidade !== FINALIDADE_INSCRICAO || gravados : gravados;
  });
  /** No processo não se acrescenta pressuposto: a seção, quando aparece, só retira o que veio gravado. */
  protected readonly possiveis = computed(() => {
    const { conteudo, catalogo, finalidade, dadosDaInscricao } = this.contexto();
    return dadosDaInscricao === null
      ? pressupostosParaAcrescentar(conteudo, catalogo, finalidade)
      : [];
  });
  protected readonly grupos = computed(() => dadosEmGrupo(this.possiveis()));
  protected readonly escolha = computed(() =>
    this.possiveis().some((dado) => dado.codigo === this.escolhido()) ? this.escolhido() : '',
  );

  protected nomeDoDado(codigo: string): string {
    return this.contexto().nomes.get(codigo) ?? codigo;
  }

  protected acrescentar(): void {
    const dado = this.escolha();
    if (dado === '') return;
    this.conteudoChange.emit(acrescentarPressuposto(this.contexto().conteudo, dado));
    this.escolhido.set('');
    this.anuncio.emit(`“${this.nomeDoDado(dado)}” passa a ser pressuposto.`);
    this.devolverOFoco();
  }

  protected retirar(dado: string): void {
    aplicarEdicao(this.resultadoDaRetirada(dado), this, () => {
      this.anuncio.emit(`“${this.nomeDoDado(dado)}” deixou de ser pressuposto.`);
      this.devolverOFoco();
    });
  }

  /** No processo, o dado que a inscrição coleta continua conhecido sem o pressuposto: as regras que o citam seguem válidas. */
  private resultadoDaRetirada(dado: string): ResultadoDaEdicao {
    const contexto = this.contexto();
    const { conteudo, dadosDaInscricao } = contexto;
    if (!(dadosDaInscricao ?? []).includes(dado))
      return removerPressuposto(conteudo, dado, contexto);
    return { ok: true, conteudo: conteudoSemOPressuposto(conteudo, dado) };
  }

  /** Sem o combo, que some quando a seção some ou fica sem opção, o foco volta ao título do formulário. */
  private devolverOFoco(): void {
    focarDepois(this.injector, `${this.idBase()}-pressuposto`, `${this.idBase()}-titulo`);
  }
}
