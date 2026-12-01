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

import { ValorLegivelDirective } from '@uniplus/shared-ui/components';
import { ComboboxComponent } from '@uniplus/shared-ui/components';
import { aplicarEdicao } from '../edicao';
import { dadosEmGrupo } from '../dados-em-grupo';
import { focarDepois } from '../foco';
import { idDaPagina, idDoGrupo, idDoItem } from '../ids';
import { type ContextoDoEditor } from '../modelo/contexto-do-editor';
import { LIMITES_DO_FORMULARIO } from '../modelo/constantes';
import { acrescentarGrupo, grupoAcrescentado } from '../modelo/grupos';
import { acrescentarCampo } from '../modelo/itens';
import {
  type ConteudoDoFormulario,
  type PaginaDoFormulario,
  type GrupoDoFormulario,
} from '../modelo/tipos';

const SEM_DADO_QUE_CASE = 'Nenhum dado do candidato casa com o que você digitou.';

/** O acréscimo de um campo ou de um grupo repetível ao fim de uma seção. */
@Component({
  selector: 'insc-acrescentar-na-secao',
  standalone: true,
  imports: [ValorLegivelDirective, ComboboxComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../anfitriao.css',
  template: `
    <div class="editor-formulario__acrescentar">
      <div class="field">
        <label class="field__label" [attr.for]="campo.campoId">Campo a acrescentar</label>
        <ui-combobox
          #campo
          [id]="idDaSecao() + '-acrescentar'"
          rotulo="Dados do candidato"
          placeholder="Escolha o dado do candidato"
          [textoSemResultado]="semDadoQueCase"
          [contagemVisivel]="false"
          [grupos]="grupos()"
          [value]="escolha()"
          [disabled]="contexto().disabled || contexto().noTeto || paraAcrescentar().length === 0"
          [descritoPor]="contexto().noTeto ? contexto().idBase + '-teto' : null"
          (valueChange)="dadoEscolhido.set($event)"
        />
      </div>
      <button
        class="btn btn--secondary btn--sm"
        type="button"
        [disabled]="contexto().disabled || contexto().noTeto || escolha() === ''"
        (click)="acrescentarOItem()"
      >
        <i class="pi pi-plus" aria-hidden="true"></i> Acrescentar campo
      </button>
    </div>

    @if (contexto().dadosDeMembro.length > 0) {
      <div class="editor-formulario__acrescentar">
        <div class="field">
          <label class="field__label" [for]="idDaSecao() + '-grupo-rotulo'"
            >Rótulo do grupo repetível</label
          >
          <input
            class="input"
            type="text"
            [id]="idDaSecao() + '-grupo-rotulo'"
            [value]="rotuloDoGrupo()"
            [maxLength]="limites.rotulo"
            [disabled]="contexto().disabled"
            (input)="rotuloDoGrupo.set(valorDe($event))"
          />
        </div>
        <div class="field">
          <label class="field__label" [for]="idDaSecao() + '-grupo-campo'"
            >Primeiro campo de cada ocorrência</label
          >
          <select
            class="select"
            [id]="idDaSecao() + '-grupo-campo'"
            [disabled]="contexto().disabled"
            (change)="membroEscolhido.set(valorDe($event))"
          >
            <option value="" [selected]="membro() === ''">Escolha o dado do membro</option>
            @for (dado of contexto().dadosDeMembro; track dado.codigo) {
              <option [value]="dado.codigo" [selected]="membro() === dado.codigo">
                {{ dado.nome }}
              </option>
            }
          </select>
        </div>
        <button
          class="btn btn--secondary btn--sm"
          type="button"
          [disabled]="contexto().disabled || rotuloDoGrupo().trim() === '' || membro() === ''"
          (click)="acrescentarOGrupo()"
        >
          <i class="pi pi-plus" aria-hidden="true"></i> Acrescentar grupo repetível
        </button>
      </div>
    }
  `,
})
export class AcrescentarNaSecaoComponent {
  private readonly injector = inject(Injector);

  readonly contexto = input.required<ContextoDoEditor>();
  readonly pagina = input.required<PaginaDoFormulario>();

  readonly conteudoChange = output<ConteudoDoFormulario>();
  readonly anuncio = output<string>();

  protected readonly limites = LIMITES_DO_FORMULARIO;
  protected readonly semDadoQueCase = SEM_DADO_QUE_CASE;

  protected readonly dadoEscolhido = signal('');
  protected readonly rotuloDoGrupo = signal('');
  protected readonly membroEscolhido = signal('');

  protected readonly idDaSecao = computed(() =>
    idDaPagina(this.contexto().idBase, this.pagina().codigo),
  );
  protected readonly paraAcrescentar = computed(() => this.contexto().paraAcrescentar);
  protected readonly grupos = computed(() => dadosEmGrupo(this.paraAcrescentar()));
  /** O dado escolhido, enquanto ainda pode ser acrescentado — outra seção pode tê-lo levado. */
  protected readonly escolha = computed(() =>
    this.paraAcrescentar().some((dado) => dado.codigo === this.dadoEscolhido())
      ? this.dadoEscolhido()
      : '',
  );
  /** O dado de membro escolhido para o grupo novo, enquanto ainda pode ser usado. */
  protected readonly membro = computed(() =>
    this.contexto().dadosDeMembro.some((dado) => dado.codigo === this.membroEscolhido())
      ? this.membroEscolhido()
      : '',
  );

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected acrescentarOItem(): void {
    const { conteudo, catalogo, conteudoParaCitacoes } = this.contexto();
    const dado = this.paraAcrescentar().find((f) => f.codigo === this.escolha());
    if (dado === undefined) return;
    const citacoes = { catalogo, dadosConhecidosAntes: conteudoParaCitacoes.pressupostos ?? [] };
    aplicarEdicao(acrescentarCampo(conteudo, dado, this.pagina().codigo, citacoes), this, () => {
      this.dadoEscolhido.set('');
      this.anuncio.emit(
        `Campo “${dado.nome}” acrescentado ao fim de ${this.pagina().apresentacao.titulo}.`,
      );
      focarDepois(this.injector, `${idDoItem(this.contexto().idBase, dado.codigo)}-rotulo`);
    });
  }

  protected acrescentarOGrupo(): void {
    const { conteudo, catalogo, dadosDeMembro } = this.contexto();
    const rotulo = this.rotuloDoGrupo();
    const primeiroCampo = dadosDeMembro.find((f) => f.codigo === this.membro());
    if (primeiroCampo === undefined) return;
    const novo = { rotulo, paginaCodigo: this.pagina().codigo, primeiroCampo };
    aplicarEdicao(acrescentarGrupo(conteudo, novo, catalogo), this, (editado) =>
      this.anunciarOGrupoNovo(rotulo, grupoAcrescentado(conteudo, editado)),
    );
  }

  private anunciarOGrupoNovo(rotulo: string, grupo: GrupoDoFormulario | undefined): void {
    this.rotuloDoGrupo.set('');
    this.membroEscolhido.set('');
    this.anuncio.emit(
      `Grupo repetível “${rotulo.trim()}” acrescentado ao fim de ${this.pagina().apresentacao.titulo}.`,
    );
    if (grupo === undefined) return;
    focarDepois(this.injector, `${idDoGrupo(this.contexto().idBase, grupo.codigo)}-rotulo`);
  }
}
