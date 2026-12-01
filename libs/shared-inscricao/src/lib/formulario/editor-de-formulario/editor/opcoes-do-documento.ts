import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { problemaDoGrupoDeOpcoes } from '../modelo/problemas-da-restricao';
import {
  recusasDaRestricao,
  recusasDoGrupoDeOpcoes,
  type RecusasDoConteudo,
} from '../modelo/recusas';
import { ErrosDaRestricaoComponent } from '../restricoes/erros-da-restricao';
import { RESTRICAO_OPCOES_PERMITIDAS } from '../modelo/restricoes-de-valor';
import { type ItemDoFormulario, type RestricaoDeValor } from '../modelo/tipos';

@Component({
  selector: 'insc-opcoes-do-documento',
  standalone: true,
  imports: [ErrosDaRestricaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="editor-formulario__restricao" [attr.aria-describedby]="descricao()">
      <legend class="field__label">Opções do documento de identificação</legend>
      <p class="field__hint" [id]="idBase() + '-instrucao'">
        Marque os documentos que o candidato pode apresentar. Nesta seção, só estas opções podem ser
        alteradas.
      </p>
      @if (valores() === null) {
        <p class="field__hint" [id]="idBase() + '-indisponivel'">
          Não foi possível carregar a lista de documentos. As opções não podem ser alteradas agora.
        </p>
      }
      <div class="editor-formulario__opcoes">
        @for (valor of opcoes(); track valor) {
          <label class="checkbox">
            <input
              type="checkbox"
              [value]="valor"
              [checked]="grupo().valores.includes(valor)"
              [disabled]="disabled() || valores() === null"
              [attr.aria-invalid]="mensagens().length > 0 ? 'true' : null"
              [attr.aria-describedby]="descricao()"
              (change)="alternar($event)"
            />
            <span class="checkbox__box" aria-hidden="true"></span>
            {{
              (valores() ?? []).includes(valor)
                ? (rotulos().get(valor) ?? valor)
                : 'Documento fora da lista atual (código ' + valor + ')'
            }}
          </label>
        }
      </div>
      <div role="alert">
        <insc-erros-da-restricao
          [problema]="problema()"
          [recusas]="mensagens()"
          [idBase]="idBase()"
        />
      </div>
    </fieldset>
  `,
})
export class OpcoesDoDocumentoComponent {
  readonly item = input.required<ItemDoFormulario>();
  readonly valores = input.required<readonly string[] | null>();
  readonly rotulos = input.required<ReadonlyMap<string, string>>();
  readonly recusas = input<RecusasDoConteudo | null>(null);
  readonly idBase = input.required<string>();
  readonly disabled = input(false);
  readonly itemChange = output<ItemDoFormulario>();

  protected readonly restricao = computed(() =>
    this.item().regras.restricoes?.find((r) => r.tipo === RESTRICAO_OPCOES_PERMITIDAS),
  );
  protected readonly grupo = computed(() => {
    const restricao = this.restricao();
    return restricao === undefined
      ? { quando: null, valores: this.valores() ?? [] }
      : (restricao.entradas?.[0] ?? { quando: null, valores: [] });
  });
  protected readonly opcoes = computed(() => [
    ...(this.valores() ?? []),
    ...this.grupo().valores.filter((valor) => !(this.valores() ?? []).includes(valor)),
  ]);
  protected readonly problema = computed(() =>
    this.valores() === null && this.restricao() === undefined
      ? null
      : problemaDoGrupoDeOpcoes(this.grupo()),
  );
  protected readonly mensagens = computed(() => {
    const recusas = this.recusas();
    const codigo = this.item().dadoCodigo;
    const restricoes = recusas?.porRestricao.get(codigo) ?? [];
    return [
      ...(recusas?.porItem.get(codigo) ?? []),
      ...recusasDaRestricao(restricoes, RESTRICAO_OPCOES_PERMITIDAS),
      ...recusasDoGrupoDeOpcoes(restricoes, this.grupo()),
    ];
  });
  protected readonly descricao = computed(() =>
    [
      `${this.idBase()}-instrucao`,
      ...(this.valores() === null ? [`${this.idBase()}-indisponivel`] : []),
      ...(this.problema() === null ? [] : [`${this.idBase()}-erro`]),
      ...(this.mensagens().length === 0 ? [] : [`${this.idBase()}-recusas`]),
    ].join(' '),
  );

  protected alternar(evento: Event): void {
    const caixa = evento.target as HTMLInputElement;
    const grupo = caixa.closest('fieldset');
    const valores = [...(grupo?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])]
      .filter((opcao) => opcao.checked)
      .map((opcao) => opcao.value);
    this.itemChange.emit(comOpcoesPermitidas(this.item(), valores));
  }
}

function comOpcoesPermitidas(item: ItemDoFormulario, valores: readonly string[]): ItemDoFormulario {
  const restricoes = (item.regras.restricoes ?? []).filter(
    (restricao) => restricao.tipo !== RESTRICAO_OPCOES_PERMITIDAS,
  );
  const nova: RestricaoDeValor = {
    tipo: RESTRICAO_OPCOES_PERMITIDAS,
    entradas: [{ quando: null, valores }],
  };
  return { ...item, regras: { ...item.regras, restricoes: [...restricoes, nova] } };
}
