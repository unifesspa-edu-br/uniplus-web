import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { AjudaDaOpcaoComponent } from '@uniplus/shared-ui/components';

import { type CondicaoEmClausula } from '../editor-de-condicoes/condicoes/condicoes-em-clausulas';
import { type DadoEscolhivel } from '../editor-de-condicoes/condicoes/dados-escolhiveis';
import { EditorDeCondicoesComponent } from '../editor-de-condicoes/editor-de-condicoes';
import type { PredicadoNoWire } from '../editor-de-formulario/modelo/tipos';
import {
  paraPredicado,
  problemasDasCondicoes,
  recopiarSeMudouPorFora,
} from '../editor-de-formulario/predicado-em-edicao';
import {
  type DocumentoExigidoDoFormulario,
  type ConsequenciaDoDescumprimento,
  type OpcaoDoDocumento,
  type RecusasDoDocumento,
} from './documentos-exigidos';
import { NormasDoDocumentoComponent } from './normas-do-documento';

export const SEM_RECUSAS: RecusasDoDocumento = {
  quando: [],
  obrigatorio: [],
  demais: [],
};

/**
 * Um documento exigido: a fase e o tipo de documento, se é obrigatório, a consequência de não o
 * apresentar, de quem é cobrado (as condições sobre dados do candidato) e as normas que o sustentam. Devolve o
 * documento inteiro a cada mudança.
 */
@Component({
  selector: 'insc-documento-exigido',
  standalone: true,
  imports: [
    AjudaDaOpcaoComponent,
    EditorDeCondicoesComponent,
    NormasDoDocumentoComponent,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="editor-formulario__item" [attr.aria-labelledby]="idDe('titulo')">
      <div class="editor-formulario__cabecalho">
        <h4 class="editor-formulario__titulo-item" [id]="idDe('titulo')">
          {{ posicao() }}. {{ nomeDoTipo() }}
        </h4>
        <code>{{ documento().tipoDocumentoCodigo }}</code>
        <div class="editor-formulario__acoes-do-cabecalho">
          <button
            class="btn btn--tertiary btn--sm"
            type="button"
            [id]="idDe('remover')"
            [disabled]="disabled()"
            [attr.aria-label]="
              'Remover a exigência de ' + nomeDoTipo() + ' na fase ' + nomeDaFase()
            "
            (click)="remover.emit()"
          >
            Remover
          </button>
        </div>
      </div>

      @if (recusas().demais.length > 0) {
        <ul class="editor-formulario__erros u-list" role="alert">
          @for (erro of recusas().demais; track $index) {
            <li class="field__error">{{ erro }}</li>
          }
        </ul>
      }

      <div class="form-grid">
        <div class="field">
          <label class="field__label is-required" [for]="idDe('fase')">Fase</label>
          <select
            class="select"
            [id]="idDe('fase')"
            [disabled]="disabled()"
            (change)="trocar({ faseCodigo: valorDe($event) })"
          >
            @for (fase of fasesComAGravada(); track fase.codigo) {
              <option [value]="fase.codigo" [selected]="fase.codigo === documento().faseCodigo">
                {{ fase.nome }}
              </option>
            }
          </select>
        </div>

        <div class="field">
          <label class="field__label is-required" [for]="idDe('tipo')">Tipo de documento</label>
          <select
            class="select"
            [id]="idDe('tipo')"
            [disabled]="disabled()"
            (change)="trocar({ tipoDocumentoCodigo: valorDe($event) })"
          >
            @for (tipo of tiposComOGravado(); track tipo.codigo) {
              <option
                [value]="tipo.codigo"
                [selected]="tipo.codigo === documento().tipoDocumentoCodigo"
              >
                {{ tipo.nome }}
              </option>
            }
          </select>
        </div>

        <div class="field">
          <label class="field__label is-required" [for]="idDe('consequencia')"
            >Se o candidato não apresentar</label
          >
          <select
            class="select"
            [id]="idDe('consequencia')"
            [attr.aria-describedby]="descricaoDaConsequencia() ? idDe('consequencia-ajuda') : null"
            [disabled]="disabled()"
            (change)="trocarConsequencia($event)"
          >
            <option value="" [selected]="documento().consequenciaDoDescumprimento === null">
              Sem consequência definida
            </option>
            @for (consequencia of consequencias(); track consequencia.valor) {
              <option
                [value]="consequencia.valor"
                [selected]="consequencia.valor === documento().consequenciaDoDescumprimento"
              >
                {{ consequencia.rotulo }}
              </option>
            }
          </select>
          <ui-ajuda-da-opcao
            [id]="idDe('consequencia-ajuda')"
            [descricao]="descricaoDaConsequencia()"
          />
        </div>

        <div class="field">
          <label class="checkbox">
            <input
              type="checkbox"
              [id]="idDe('obrigatorio')"
              [attr.aria-invalid]="recusas().obrigatorio.length > 0 || null"
              [attr.aria-describedby]="
                descricaoDaRecusa('obrigatorio-recusa', recusas().obrigatorio)
              "
              [checked]="documento().obrigatorio"
              [disabled]="disabled()"
              (change)="trocarObrigatorio($event)"
            />
            <span class="checkbox__box" aria-hidden="true"></span>
            Documento obrigatório
          </label>
          @if (recusas().obrigatorio.length > 0) {
            <div [id]="idDe('obrigatorio-recusa')" role="alert">
              @for (erro of recusas().obrigatorio; track $index) {
                <p class="field__error">{{ erro }}</p>
              }
            </div>
          }
        </div>
      </div>

      @if (formatosOferecidos().length) {
        <fieldset
          class="field"
          [disabled]="disabled()"
          [attr.aria-describedby]="idDe('formatos-ajuda')"
        >
          <legend class="field__label">Formatos próprios do modelo</legend>
          <p class="field__hint" [id]="idDe('formatos-ajuda')">
            Com todos desmarcados, vale o que o tipo de documento aceita. O envio recebe PDF, JPEG e
            PNG; se o tipo aceitar algum outro formato, marque os formatos aqui.
          </p>
          @for (formato of formatosVisiveis(); track formato.codigo) {
            <label class="checkbox">
              <input
                type="checkbox"
                [id]="idDe('formato-' + formato.codigo)"
                [formControl]="formatos.controls[formato.codigo]"
              />
              <span class="checkbox__box" aria-hidden="true"></span>
              {{ formato.nome }}
            </label>
          }
        </fieldset>
      }

      <insc-editor-de-condicoes
        legenda="Exigido só de quem atende a condição"
        textoSemCondicao="Exigido de todo candidato."
        [condicoes]="condicoes()"
        [dados]="dados()"
        [idBase]="idDe('quando')"
        [disabled]="disabled()"
        [erros]="problemas()"
        (condicoesChange)="trocarCondicoes($event)"
      />
      @if (recusas().quando.length > 0) {
        <ul class="editor-formulario__erros u-list" role="alert">
          @for (erro of recusas().quando; track $index) {
            <li class="field__error">{{ erro }}</li>
          }
        </ul>
      }

      <insc-normas-do-documento
        [bases]="basesLegais()"
        [idBase]="idBase()"
        [disabled]="disabled()"
        (basesChange)="trocar({ basesLegais: $event })"
      />
    </article>
  `,
})
export class DocumentoExigidoComponent {
  readonly documento = input.required<DocumentoExigidoDoFormulario>();
  readonly posicao = input.required<number>();
  readonly fases = input.required<readonly OpcaoDoDocumento[]>();
  readonly tipos = input.required<readonly OpcaoDoDocumento[]>();
  readonly formatosOferecidos = input<readonly OpcaoDoDocumento[]>([]);
  /** As consequências do descumprimento que a API oferece, com o rótulo dela. */
  readonly consequenciasOferecidas = input.required<readonly ConsequenciaDoDescumprimento[]>();
  readonly dados = input.required<readonly DadoEscolhivel[]>();
  readonly idBase = input.required<string>();
  readonly disabled = input<boolean>(false);
  /** Os dados do candidato que o modelo coleta ou conhece antes; a condição que cita outro é marcada antes do envio. Nulo: sem conferência. */
  readonly citaveis = input<ReadonlySet<string> | null>(null);
  readonly recusas = input<RecusasDoDocumento>(SEM_RECUSAS);

  readonly documentoChange = output<DocumentoExigidoDoFormulario>();
  readonly remover = output<void>();

  protected readonly condicoes = linkedSignal<PredicadoNoWire, readonly CondicaoEmClausula[]>({
    source: () => this.documento().quando,
    computation: recopiarSeMudouPorFora,
  });

  protected readonly formatos = new FormRecord<FormControl<boolean>>({});

  constructor() {
    effect(() => this.sincronizarFormatos());
    effect(() => {
      this.formatosOferecidos();
      if (this.disabled()) this.formatos.disable({ emitEvent: false });
      else this.formatos.enable({ emitEvent: false });
    });
    this.formatos.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.emitirFormatos());
  }

  protected readonly formatosVisiveis = computed(() => {
    const oferecidos = this.formatosOferecidos();
    const selecionados = this.documento().requisitos?.formatosPermitidos ?? [];
    const antigos = selecionados.filter(
      (codigo) => !oferecidos.some((item) => item.codigo === codigo),
    );
    return [
      ...oferecidos,
      ...antigos.map((codigo) => ({ codigo, nome: `${codigo} (não disponível para envio)` })),
    ];
  });

  private sincronizarFormatos(): void {
    const oferecidos = this.formatosVisiveis();
    const selecionados = this.documento().requisitos?.formatosPermitidos ?? [];
    for (const codigo of Object.keys(this.formatos.controls)) {
      if (!oferecidos.some((formato) => formato.codigo === codigo))
        this.formatos.removeControl(codigo, { emitEvent: false });
    }
    for (const { codigo } of oferecidos) {
      if (!this.formatos.controls[codigo])
        this.formatos.addControl(codigo, new FormControl(false, { nonNullable: true }), {
          emitEvent: false,
        });
      this.formatos.controls[codigo].setValue(selecionados.includes(codigo), { emitEvent: false });
    }
  }

  private emitirFormatos(): void {
    const selecionados = Object.entries(this.formatos.getRawValue())
      .filter(([, marcado]) => marcado)
      .map(([codigo]) => codigo);
    this.trocar({
      requisitos: {
        prazoDeEmissao: null,
        validade: null,
        ...this.documento().requisitos,
        formatosPermitidos: selecionados.length ? selecionados : null,
      },
    });
  }

  protected readonly basesLegais = computed(() => this.documento().basesLegais ?? []);
  protected readonly problemas = computed(() => {
    const citaveis = this.citaveis();
    const problemas = { ...problemasDasCondicoes(this.condicoes(), this.dados()) };
    this.condicoes().forEach((condicao, indice) => {
      const semConferir =
        problemas[indice] !== undefined || citaveis === null || condicao.dado === '';
      if (!semConferir && !citaveis.has(condicao.dado)) {
        problemas[indice] = 'o modelo não coleta este dado do candidato nem o conhece antes dele';
      }
    });
    return problemas;
  });

  /** O código gravado aparece mesmo que o vocabulário não o traga mais, para não trocá-lo sem aviso. */
  protected readonly fasesComAGravada = computed(() =>
    comOGravado(this.fases(), this.documento().faseCodigo),
  );
  protected readonly tiposComOGravado = computed(() =>
    comOGravado(this.tipos(), this.documento().tipoDocumentoCodigo),
  );
  protected readonly consequencias = computed(() => {
    const gravada = this.documento().consequenciaDoDescumprimento;
    const oferecidas = this.consequenciasOferecidas().map(({ codigo, rotulo }) => ({
      valor: codigo,
      rotulo,
    }));
    return gravada === null || oferecidas.some((consequencia) => consequencia.valor === gravada)
      ? oferecidas
      : [{ valor: gravada, rotulo: gravada }, ...oferecidas];
  });
  protected readonly descricaoDaConsequencia = computed(
    () =>
      this.consequenciasOferecidas().find(
        (opcao) => opcao.codigo === this.documento().consequenciaDoDescumprimento,
      )?.descricao,
  );

  protected readonly nomeDoTipo = computed(() =>
    nomeDe(this.tipos(), this.documento().tipoDocumentoCodigo),
  );
  protected readonly nomeDaFase = computed(() => nomeDe(this.fases(), this.documento().faseCodigo));

  protected descricaoDaRecusa(parte: string, recusas: readonly string[]): string | null {
    return recusas.length > 0 ? this.idDe(parte) : null;
  }

  protected idDe(parte: string): string {
    return `${this.idBase()}-${parte}`;
  }

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected trocar(mudanca: Partial<DocumentoExigidoDoFormulario>): void {
    this.documentoChange.emit({ ...this.documento(), ...mudanca });
  }

  protected trocarConsequencia(evento: Event): void {
    const codigo = this.valorDe(evento);
    this.trocar({ consequenciaDoDescumprimento: codigo === '' ? null : codigo });
  }

  protected trocarObrigatorio(evento: Event): void {
    this.trocar({ obrigatorio: (evento.target as HTMLInputElement).checked });
  }

  protected trocarCondicoes(condicoes: readonly CondicaoEmClausula[]): void {
    this.condicoes.set(condicoes);
    this.trocar({ quando: paraPredicado(condicoes) });
  }
}

function comOGravado(
  opcoes: readonly OpcaoDoDocumento[],
  gravado: string,
): readonly OpcaoDoDocumento[] {
  return opcoes.some((opcao) => opcao.codigo === gravado)
    ? opcoes
    : [{ codigo: gravado, nome: `${gravado} (fora do vocabulário)` }, ...opcoes];
}

function nomeDe(opcoes: readonly OpcaoDoDocumento[], codigo: string): string {
  return opcoes.find((opcao) => opcao.codigo === codigo)?.nome ?? codigo;
}
