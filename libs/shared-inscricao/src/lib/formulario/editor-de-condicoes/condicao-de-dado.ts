import { MOTIVO_DA_PROTECAO_PENDENTE } from './motivo-da-protecao-pendente';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';

import { ComboboxComponent, type UiComboboxGroup } from '@uniplus/shared-ui/components';
import { ValorDeMunicipioComponent } from '@uniplus/shared-ui/components';
import { alcanceDaCondicao } from './condicoes/conferencia-da-condicao';
import { operadorPadrao, rotuloDoValor, type DadoEscolhivel } from './condicoes/dados-escolhiveis';
import {
  RESPOSTAS_BOOLEANAS,
  comOperador,
  comValorEscalar,
  comValoresDeLista,
  type CondicaoDeDado,
  type OpcaoDeValor,
  valorEscalarDe,
  valoresDeListaDe,
} from './condicoes/valor-da-condicao';
import { comparaComLista } from '../formulario-do-candidato/interpretador/predicado';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';

/**
 * Uma condição sobre um dado do candidato: o dado, a comparação e o valor.
 *
 * Os três vêm do catálogo institucional e não de texto livre — são vocabulário fechado do
 * lado do servidor, e digitar "=" onde ele espera "IGUAL" era recusado no 422 sem dizer qual
 * dos três campos estava errado. O valor muda de controle com o domínio: lista de escolha
 * para "é um de", duas respostas fechadas para sim-ou-não, seleção para categórico e campo
 * numérico para o resto. O município, que não vem em lista, é escolhido pela busca no Geo.
 *
 * O componente guarda o dado restrito com que a condição chegou, para permitir escolhê-lo
 * novamente mesmo quando deixa de constar no catálogo. Devolve a condição inteira a cada
 * mudança, preservando os campos extras (a cláusula, por exemplo).
 *
 * Acessibilidade: todo controle tem rótulo associado; o que a condição alcança é anunciado
 * como `status`; o erro informado pelo hospedeiro é anunciado como `alert` e ligado ao
 * controle de valor por `aria-describedby`. O conteúdo projetado entra após o valor — é o
 * lugar de uma ação da linha, como remover.
 */
@Component({
  selector: 'insc-condicao-de-dado',
  standalone: true,
  imports: [ValorLegivelDirective, ComboboxComponent, ValorDeMunicipioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-field">
      <label class="label" [attr.for]="idDe('dado')">Dado do candidato</label>
      <select
        class="select"
        [attr.id]="idDe('dado')"
        [disabled]="disabled()"
        (change)="escolherDado(valorDe($event))"
      >
        @if (permiteSemDado()) {
          <option value="" [selected]="condicao().dado === ''">Escolha o dado</option>
        }
        @for (dado of dadosDisponiveis(); track dado.codigo) {
          <option
            [value]="dado.codigo"
            [selected]="dado.codigo === condicao().dado"
            [disabled]="!podeEscolher(dado)"
          >
            {{ dado.nome
            }}{{
              dado.soSeMantemOndeJaCitado === 'PROTECAO_PENDENTE'
                ? ' — ' + motivoDoDadoPendente
                : dado.soSeMantemOndeJaCitado === 'FORA_DO_ALCANCE'
                  ? ' — fora do alcance desta fase'
                  : dado.soSeMantemOndeJaCitado === 'DOMINIO_DINAMICO_VAZIO'
                    ? ' — sem valores disponíveis nesta fase'
                    : ''
            }}
          </option>
        }
        @if (condicao().dado !== '' && dadoAtual() === undefined) {
          <option [value]="condicao().dado" selected>
            {{ condicao().dado }} — fora do catálogo
          </option>
        }
      </select>
    </div>

    @if (condicao().dado !== '' || !permiteSemDado()) {
      <div class="form-field">
        <label class="label" [attr.for]="idDe('operador')">Comparação</label>
        <select
          class="select"
          [attr.id]="idDe('operador')"
          [disabled]="disabled()"
          (change)="escolherOperador(valorDe($event))"
        >
          @for (opcao of operadores(); track opcao.codigo) {
            <option [value]="opcao.codigo" [selected]="opcao.codigo === condicao().operador">
              {{ opcao.rotulo }}
            </option>
          }
        </select>
      </div>

      @if (dadoAtual()?.municipio) {
        <!--
          Município: a lista do país não vem inteira, e o valor é escolhido pela busca no Geo e
          gravado pelo código IBGE — um só, ou vários na comparação com lista.
        -->
        <div class="form-field condicao-de-dado__valor">
          <label class="label" [attr.for]="municipioCampo.campoId()">
            {{ comparaComLista(condicao().operador) ? 'Municípios' : 'Município' }}
          </label>
          <ui-valor-de-municipio
            #municipioCampo
            [rotulo]="
              comparaComLista(condicao().operador)
                ? rotuloDosValores()
                : 'Município que satisfaz a condição'
            "
            [multiplo]="comparaComLista(condicao().operador)"
            [values]="municipiosEscolhidos()"
            [disabled]="disabled()"
            [invalido]="erro() !== ''"
            [descritoPor]="ligacoes()"
            (valuesChange)="escolherMunicipios($event)"
          />
        </div>
      } @else if (comparaComLista(condicao().operador)) {
        <div class="form-field condicao-de-dado__valor">
          <label class="label" [attr.for]="valoresCampo.campoId">Valores</label>
          <ui-combobox
            #valoresCampo
            multiplo
            [rotulo]="rotuloDosValores()"
            placeholder="Escolha ao menos um"
            textoSemResultado="Nenhum valor do domínio casa com o que você digitou."
            [grupos]="grupos()"
            [values]="valoresDaLista()"
            [disabled]="disabled()"
            [invalido]="erro() !== ''"
            [descritoPor]="ligacoes()"
            (valuesChange)="escolherValores($event)"
          />
        </div>
      } @else if (dadoAtual()?.tipoDominio === 'BOOLEANO') {
        <div class="form-field condicao-de-dado__valor">
          <label class="label" [attr.for]="idDe('valor')">Resposta</label>
          <!--
            Duas opções fechadas, nunca texto livre: um campo de texto aqui aceitaria "Sim" e
            gravaria o contrário do que foi escrito, e o servidor aceitaria, porque "não"
            também é booleano válido.
          -->
          <select
            class="select"
            [attr.id]="idDe('valor')"
            [disabled]="disabled()"
            [attr.aria-invalid]="erro() !== '' ? 'true' : null"
            [attr.aria-describedby]="ligacoes()"
            (change)="escolherValor(valorDe($event))"
          >
            <option value="" [selected]="valorEscalar() === ''">Escolha a resposta</option>
            @for (resposta of respostasBooleanas; track resposta.valor) {
              <option [value]="resposta.valor" [selected]="resposta.valor === valorEscalar()">
                {{ resposta.rotulo }}
              </option>
            }
          </select>
        </div>
      } @else if (valoresEscolhiveis().length > 0) {
        <div class="form-field condicao-de-dado__valor">
          <label class="label" [attr.for]="idDe('valor')">Valor</label>
          <select
            class="select"
            [attr.id]="idDe('valor')"
            [disabled]="disabled()"
            [attr.aria-invalid]="erro() !== '' ? 'true' : null"
            [attr.aria-describedby]="ligacoes()"
            (change)="escolherValor(valorDe($event))"
          >
            <option value="" [selected]="valorEscalar() === ''">Escolha o valor</option>
            @for (opcao of valoresEscolhiveis(); track opcao.valor) {
              <option [value]="opcao.valor" [selected]="opcao.valor === valorEscalar()">
                {{ opcao.rotulo }}
              </option>
            }
          </select>
        </div>
      } @else {
        <!--
          Dado numérico: o domínio não tem lista de valores, e o que ele aceita é um inteiro —
          decimal é recusado pelo servidor.
        -->
        <div class="form-field condicao-de-dado__valor">
          <label class="label" [attr.for]="idDe('valor')">Valor</label>
          <input
            class="input"
            type="text"
            inputmode="numeric"
            [attr.id]="idDe('valor')"
            [value]="valorEscalar()"
            [disabled]="disabled()"
            [attr.aria-invalid]="erro() !== '' ? 'true' : null"
            [attr.aria-describedby]="ligacoes()"
            (input)="escolherValor(valorDe($event))"
          />
        </div>
      }

      <ng-content />

      @if (alcance() !== '') {
        <!--
          "não é feminino" e "é masculino" não são a mesma coisa: a primeira alcança também
          quem declarou outro valor do domínio. Dizer o que cada condição alcança é o que
          torna a escolha consciente antes da gravação.
        -->
        <p class="field__hint condicao-de-dado__nota" role="status" [attr.id]="idDe('alcance')">
          {{ alcance() }}
        </p>
      }

      @if (erro() !== '') {
        <p class="field__error condicao-de-dado__nota" role="alert" [attr.id]="idDe('erro')">
          {{ erro() }}
        </p>
      }
    } @else {
      <!--
        Sem dado escolhido não há o que comparar nem com o quê: um seletor de comparação sem
        opção nenhuma, rotulado, é caixa inerte que não explica a si mesma.
      -->
      <p class="field__hint condicao-de-dado__nota">
        Escolha o dado do candidato para declarar a comparação e o valor.
      </p>
    }
  `,
})
export class CondicaoDeDadoComponent {
  protected readonly motivoDoDadoPendente = MOTIVO_DA_PROTECAO_PENDENTE;
  readonly condicao = input.required<CondicaoDeDado>();
  readonly dados = input.required<readonly DadoEscolhivel[]>();
  /** Prefixo dos ids dos controles — único na tela, para os rótulos apontarem para eles. */
  readonly idBase = input.required<string>();
  readonly disabled = input<boolean>(false);
  /** Oferece "Escolha o dado" e, enquanto nenhum dado estiver escolhido, esconde o resto. */
  readonly permiteSemDado = input<boolean>(false);
  /** Como a lista de valores se chama para quem usa leitor de tela. */
  readonly rotuloDosValores = input<string>('Valores que satisfazem a condição');
  /** O que impede a condição de ser gravada, quando o hospedeiro já sabe. */
  readonly erro = input<string>('');

  readonly condicaoChange = output<CondicaoDeDado>();

  protected readonly respostasBooleanas = RESPOSTAS_BOOLEANAS;
  protected readonly comparaComLista = comparaComLista;

  private readonly dadoPreservado = linkedSignal({
    source: () => ({ idBase: this.idBase(), dados: this.dados() }),
    computation: ({ idBase, dados }, anterior): DadoEscolhivel | undefined => {
      if (anterior?.source.idBase === idBase && anterior.value !== undefined) return anterior.value;
      const codigo = untracked(() => this.condicao().dado);
      return dados.find(
        (dado) => dado.codigo === codigo && dado.soSeMantemOndeJaCitado !== undefined,
      );
    },
  });

  protected readonly dadosDisponiveis = computed(() => {
    const dados = this.dados();
    const preservado = this.dadoPreservado();
    return preservado && !dados.some((dado) => dado.codigo === preservado.codigo)
      ? [...dados, preservado]
      : dados;
  });

  protected readonly dadoAtual = computed(() =>
    this.dadosDisponiveis().find((dado) => dado.codigo === this.condicao().dado),
  );

  protected podeEscolher(dado: DadoEscolhivel): boolean {
    return (
      dado.soSeMantemOndeJaCitado === undefined ||
      dado.codigo === this.condicao().dado ||
      dado.codigo === this.dadoPreservado()?.codigo
    );
  }

  protected readonly operadores = computed(() => {
    const dado = this.dadoAtual();
    return dado?.operadoresAdmitidos ?? [];
  });

  protected readonly valoresEscolhiveis = computed<readonly OpcaoDeValor[]>(() => {
    const dado = this.dadoAtual();
    if (dado === undefined) return [];
    return dado.valores.map((valor) => ({ valor, rotulo: rotuloDoValor(dado, valor) }));
  });

  protected readonly grupos = computed<readonly UiComboboxGroup[]>(() => {
    const dado = this.dadoAtual();
    if (dado === undefined || dado.valores.length === 0) return [];
    return [
      {
        label: dado.nome,
        options: dado.valores.map((valor) => ({ value: valor, label: rotuloDoValor(dado, valor) })),
      },
    ];
  });

  protected readonly valorEscalar = computed(() => valorEscalarDe(this.condicao()));
  protected readonly valoresDaLista = computed(() => valoresDeListaDe(this.condicao()));
  /** Os códigos IBGE da condição sobre município, na forma de lista nos dois casos. */
  protected readonly municipiosEscolhidos = computed(() =>
    comparaComLista(this.condicao().operador)
      ? this.valoresDaLista()
      : [this.valorEscalar()].filter((codigo) => codigo !== ''),
  );

  protected readonly alcance = computed(() => {
    const dado = this.dadoAtual();
    return dado === undefined ? '' : alcanceDaCondicao(this.condicao(), dado);
  });

  /** Os ids das notas que descrevem o controle de valor — só as que existem na tela. */
  protected readonly ligacoes = computed(() => {
    const ids = [
      this.alcance() !== '' ? this.idDe('alcance') : '',
      this.erro() !== '' ? this.idDe('erro') : '',
    ].filter((id) => id !== '');
    return ids.length > 0 ? ids.join(' ') : null;
  });

  protected idDe(parte: string): string {
    return `${this.idBase()}-${parte}`;
  }

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /**
   * Troca o dado. O operador e o valor recomeçam: eles pertenciam ao domínio do dado
   * anterior, e carregá-los para outro domínio gravaria uma comparação que o servidor
   * recusa. Voltar ao "Escolha o dado" LIMPA a condição — ignorar a escolha em branco deixava
   * a tela dizendo que não havia dado enquanto o rascunho continuava com o anterior.
   */
  protected escolherDado(codigo: string): void {
    const atual = this.condicao();
    const dado = this.dadosDisponiveis().find((candidato) => candidato.codigo === codigo);

    if (codigo === '') {
      this.condicaoChange.emit({ ...atual, dado: '', operador: '', valor: '' });
    } else if (dado !== undefined && this.podeEscolher(dado)) {
      const operador = operadorPadrao(dado);
      this.condicaoChange.emit({ ...atual, dado: codigo, operador, valor: '' });
    }
  }

  protected escolherOperador(operador: string): void {
    const dado = this.dadoAtual();
    if (dado === undefined) return;

    this.condicaoChange.emit(comOperador(this.condicao(), dado, operador));
  }

  protected escolherValor(valor: string): void {
    const dado = this.dadoAtual();
    if (dado === undefined) return;

    this.condicaoChange.emit(comValorEscalar(this.condicao(), dado, valor));
  }

  protected escolherMunicipios(codigos: readonly string[]): void {
    if (comparaComLista(this.condicao().operador)) {
      this.escolherValores(codigos);
      return;
    }
    this.escolherValor(codigos[0] ?? '');
  }

  protected escolherValores(valores: readonly string[]): void {
    this.condicaoChange.emit(comValoresDeLista(this.condicao(), valores));
  }
}
