import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  afterEveryRender,
  signal,
  viewChild,
} from '@angular/core';
import { idsDeDescricao, normalizarParaBusca } from '@uniplus/shared-utils';
import { OpcaoDestacada } from './opcao-destacada';
import { ValorLegivelDirective } from '../valor-legivel/valor-legivel.directive';
import { confirmaComposicao } from '../teclado/confirma-composicao';

/** Uma escolha da lista. `value` é o que sai; `label` é o que a pessoa lê. */
export interface UiComboboxOption {
  readonly value: string;
  readonly label: string;
  /** A opção aparece na lista, mas não pode ser escolhida; o rótulo deve dizer o motivo. */
  readonly disabled?: boolean;
}

/** Escolhas sob um título — a categoria do cadastro, o tipo, o que agrupar signifique. */
export interface UiComboboxGroup {
  readonly label: string;
  readonly options: readonly UiComboboxOption[];
}

let comboboxIdSeed = 0;

/**
 * Campo de escolha com busca embutida: digitar filtra a lista, e a escolha sai pelo valor.
 *
 * Existe porque buscar num campo e escolher em outro obriga a pessoa a fazer o trabalho de
 * correlacionar os dois — ela digita, olha para o lado, e o que digitou não diz o que sobrou.
 * Aqui o que se digita e o que se escolhe são o mesmo campo.
 *
 * Segue o padrão de combobox com lista do WAI-ARIA: o campo anuncia que abre uma lista, a
 * lista é um `listbox` com `option`s agrupadas, e a opção sob o cursor do teclado é apontada
 * por `aria-activedescendant` — o foco nunca sai do campo, que é o que deixa continuar
 * digitando enquanto se navega.
 *
 * Nativo, sem biblioteca: o catálogo do design system não traz este componente, e o que a
 * biblioteca de terceiros entregaria pronto é o comportamento — o visual teria de ser escrito
 * de qualquer forma, porque o tema dela não é o do produto (ADR-0023).
 */
@Component({
  selector: 'ui-combobox',
  standalone: true,
  imports: [ValorLegivelDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:mousedown)': 'aoClicarNoDocumento($event.target)' },
  templateUrl: './combobox.html',
})
export class ComboboxComponent {
  private readonly hospedeiro = inject(ElementRef<HTMLElement>);
  private readonly semente = (comboboxIdSeed += 1);

  readonly campoId = `ui-combobox-${this.semente}`;
  protected readonly listaId = `ui-combobox-lista-${this.semente}`;
  protected readonly contagemId = `ui-combobox-contagem-${this.semente}`;

  /** Como a lista se chama para quem usa leitor de tela. */
  readonly rotulo = input.required<string>();
  readonly grupos = input.required<readonly UiComboboxGroup[]>();
  readonly value = input<string>('');
  /** O `id` do campo, para quem precisa levar o foco até ele; sem ele, vale `campoId`. */
  readonly idDoCampo = input<string | null>(null);
  readonly placeholder = input<string>('');
  readonly disabled = input<boolean>(false);
  /**
   * Na busca externa, o estado dela dito pelo hospedeiro — buscando, falha, nada achado. Vale
   * sobre a contagem enquanto há termo: as opções já escolhidas, que seguem na lista, não são
   * resultado da busca, e contá-las calaria o estado.
   */
  readonly estadoDaBusca = input<string | null>(null);
  /** A resposta não vale: o campo se anuncia inválido. */
  readonly invalido = input<boolean>(false);
  readonly obrigatorio = input<boolean>(false);
  /** Ids de fora que descrevem o campo — o erro dele, por exemplo —, somados à contagem da lista. */
  readonly descritoPor = input<string | null>(null);
  protected readonly descricoes = computed(() =>
    idsDeDescricao(this.contagemId, this.descritoPor()),
  );
  /** O que dizer quando a busca não alcança nada — o assunto é de quem usa o campo. */
  readonly textoSemResultado = input<string>('Nada encontrado.');
  /** Orientação antes da primeira consulta quando as opções dependem do servidor. */
  readonly textoSemBusca = input<string>('');

  /**
   * Aceita mais de uma escolha. Neste modo a lista não fecha ao escolher — quem marca três
   * modalidades não quer reabrir a lista três vezes — e o campo mostra o que já foi marcado.
   */
  readonly multiplo = input(false, { transform: booleanAttribute });
  readonly values = input<readonly string[]>([]);

  /**
   * A busca é do hospedeiro: o que se digita sai por `buscaChange`, e `grupos` já chega com o
   * que ela alcançou. É o caso da lista grande demais para vir inteira, como a dos municípios do
   * país; filtrar aqui de novo esconderia o que o servidor achou por outra grafia.
   */
  readonly buscaExterna = input(false, { transform: booleanAttribute });
  /** A contagem aparece sob o campo; sem ela, só o leitor de tela a anuncia. */
  readonly contagemVisivel = input(true, { transform: booleanAttribute });

  readonly valueChange = output<string>();
  readonly valuesChange = output<readonly string[]>();
  readonly buscaChange = output<string>();

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  protected readonly aberto = signal(false);

  constructor() {
    // Um `fieldset` desabilitado bloqueia o input sem aviso ao componente: a lista não pode
    // continuar aberta sobre um campo que não aceita mais escolha.
    afterEveryRender(() => {
      if (this.aberto() && this.campo().nativeElement.matches(':disabled')) this.fechar();
    });
  }

  /** O que está escrito no campo: a busca em curso, ou o rótulo do que já foi escolhido. */
  private readonly busca = signal<string | null>(null);

  /** Os rótulos marcados, na ordem da lista, resumem a escolha com o campo fechado. */
  private readonly resumoDosMarcados = computed(() => {
    const marcados = new Set(this.values());
    return this.todasAsOpcoes()
      .filter((opcao) => marcados.has(opcao.value))
      .map((opcao) => opcao.label)
      .join(', ');
  });

  private readonly rotuloDoEscolhido = computed(() => {
    const escolhido = this.value();
    return this.todasAsOpcoes().find((opcao) => opcao.value === escolhido)?.label ?? '';
  });

  protected readonly texto = computed(
    () => this.busca() ?? (this.multiplo() ? this.resumoDosMarcados() : this.rotuloDoEscolhido()),
  );

  /**
   * Se a opção não pode ser acionada. No modo múltiplo a opção já marcada continua acionável mesmo
   * desabilitada: a pessoa precisa poder desmarcar o que não vale mais.
   */
  protected indisponivel(opcao: UiComboboxOption): boolean {
    return opcao.disabled === true && !(this.multiplo() && this.marcada(opcao.value));
  }

  /** Se a opção está marcada — no modo simples, a escolha; no múltiplo, uma das escolhas. */
  protected marcada(value: string): boolean {
    return this.multiplo() ? this.values().includes(value) : this.value() === value;
  }

  private readonly todasAsOpcoes = computed<readonly UiComboboxOption[]>(() =>
    this.grupos().flatMap((grupo) => grupo.options),
  );

  /**
   * Os grupos que sobram depois da busca. Ela alcança o rótulo da opção e o do grupo — quem
   * digita "renda" quer tanto a categoria quanto cada comprovante dentro dela —, e ignora
   * acento e caixa, que é como as pessoas digitam.
   */
  protected readonly gruposVisiveis = computed<readonly UiComboboxGroup[]>(() => {
    const termo = normalizarParaBusca(this.busca() ?? '');
    if (termo === '' || this.buscaExterna()) return this.grupos();

    return this.grupos()
      .map((grupo) => ({
        ...grupo,
        options: normalizarParaBusca(grupo.label).includes(termo)
          ? grupo.options
          : grupo.options.filter((opcao) => normalizarParaBusca(opcao.label).includes(termo)),
      }))
      .filter((grupo) => grupo.options.length > 0);
  });

  /** Quantas opções a lista mostra, inclusive as que não se podem escolher. */
  protected readonly exibidas = computed(() =>
    this.gruposVisiveis().reduce((total, grupo) => total + grupo.options.length, 0),
  );
  protected readonly listaVisivel = computed(() => this.aberto() && this.exibidas() > 0);
  private readonly semOpcoes = computed(() => this.aberto() && this.exibidas() === 0);
  protected readonly classeDoStatus = computed(() => {
    if (this.contagemVisivel()) return 'field__hint';
    return this.semOpcoes() && this.textoSemResultado() !== '' ? 'combobox__vazio' : 'sr-only';
  });

  /** Quantas a pessoa pode escolher: é o que o leitor de tela ouve, sem as indisponíveis (WCAG 4.1.3). */
  protected readonly alcancadas = computed(() =>
    this.gruposVisiveis().reduce(
      (total, grupo) => total + grupo.options.filter((opcao) => !this.indisponivel(opcao)).length,
      0,
    ),
  );

  protected readonly estadoDaBuscaComTermo = computed(() =>
    this.buscaExterna() && (this.busca() ?? '') !== '' ? this.estadoDaBusca() : null,
  );

  protected readonly contagem = computed(() => {
    if (this.buscaExterna() && (this.busca() ?? '') === '' && this.textoSemBusca() !== '') {
      return this.textoSemBusca();
    }
    if (this.semOpcoes()) return this.textoSemResultado();
    const estado = this.estadoDaBuscaComTermo();
    if (estado !== null) return estado;
    const total = this.alcancadas();
    const termo = this.busca() ?? '';
    if (termo === '') {
      return total === 1 ? '1 opção disponível.' : `${total} opções disponíveis.`;
    }
    return this.contagemDaBusca(total, termo);
  });

  private contagemDaBusca(total: number, termo: string): string {
    if (total === 0) return `Nenhuma opção disponível para “${termo}”.`;
    return total === 1 ? `1 opção casa com “${termo}”.` : `${total} opções casam com “${termo}”.`;
  }

  /** A lista, achatada na ordem em que aparece — é por ela que as setas andam. */
  private readonly navegaveis = computed<readonly string[]>(() =>
    this.gruposVisiveis().flatMap((grupo) =>
      grupo.options.filter((opcao) => !this.indisponivel(opcao)).map((opcao) => opcao.value),
    ),
  );

  protected readonly destaque = new OpcaoDestacada(this.navegaveis);

  private readonly teclas: Readonly<Record<string, ((evento: KeyboardEvent) => void) | undefined>> =
    {
      ArrowDown: (evento) => this.navegarComSetas(evento),
      ArrowUp: (evento) => this.navegarComSetas(evento),
      Home: (evento) => this.irAoExtremo(evento),
      End: (evento) => this.irAoExtremo(evento),
      Enter: (evento) => this.escolherComEnter(evento),
      Escape: (evento) => this.fecharComEscape(evento),
      Tab: () => this.fechar(),
    };

  protected opcaoId(value: string): string {
    return `${this.campoId}-op-${value}`;
  }

  protected grupoId(label: string): string {
    return `${this.campoId}-gr-${label.replace(/\W+/g, '-').toLowerCase()}`;
  }

  protected abrir(): void {
    if (this.disabled()) return;
    // Abrir com o campo já vazio, e não com o rótulo do que está escolhido: quem usa teclado
    // digita a consulta ali mesmo, e ela seria inserida no rótulo — o filtro passaria a
    // procurar por "RGcpf" e não acharia nada até apagar o antigo à mão. O rótulo volta ao
    // fechar. Só na abertura: chamado de novo com a lista já aberta, apagaria a busca em curso.
    if (!this.aberto()) this.buscar('');
    this.aberto.set(true);
  }

  /** Prepara o campo para receber foco com os resultados de uma busca já feita. */
  abrirComTermo(termo: string): HTMLInputElement | null {
    if (this.bloqueado()) return null;
    this.busca.set(termo);
    this.destaque.limpar();
    this.aberto.set(true);
    return this.campo().nativeElement;
  }

  protected digitar(termo: string): void {
    this.buscar(termo);
    this.aberto.set(true);
    // Sem destacar nada: com a lista apenas sugerida, quem aperta a seta para baixo espera
    // chegar à PRIMEIRA opção. Destacar ao digitar faria a primeira seta pular para a
    // segunda, e um Enter distraído escolheria o que ninguém apontou.
    this.destaque.limpar();
  }

  /**
   * `mousedown` permite impedir a perda de foco do campo antes de escolher a opção.
   */
  protected escolherComOMouse(evento: MouseEvent, opcao: UiComboboxOption): void {
    evento.preventDefault();
    if (this.indisponivel(opcao)) return;
    this.escolher(opcao.value);
  }

  protected teclar(evento: KeyboardEvent): void {
    if (confirmaComposicao(evento)) return;
    this.teclas[evento.key]?.(evento);
  }

  private navegarComSetas(evento: KeyboardEvent): void {
    evento.preventDefault();
    if (!this.aberto()) {
      // Reabrir pela mesma porta do foco devolve o campo vazio para a próxima busca.
      this.abrir();
      return;
    }
    this.destaque.andar(evento.key === 'ArrowDown' ? 1 : -1);
  }

  private irAoExtremo(evento: KeyboardEvent): void {
    if (!this.aberto()) return;
    evento.preventDefault();
    if (evento.key === 'Home') this.destaque.irAoInicio();
    else this.destaque.irAoFim();
  }

  private escolherComEnter(evento: KeyboardEvent): void {
    const alvo = this.destaque.valor();
    if (!this.aberto()) return;
    if (alvo === null) {
      // Sem opção ativa, fecha e devolve o texto escolhido antes de enviar o formulário.
      this.fechar();
      return;
    }
    evento.preventDefault();
    // A opção apontada pode ter ficado indisponível; a marcada segue removível.
    const opcao = this.todasAsOpcoes().find((candidata) => candidata.value === alvo);
    if (opcao === undefined || this.indisponivel(opcao)) return;
    this.escolher(alvo);
  }

  private fecharComEscape(evento: KeyboardEvent): void {
    evento.preventDefault();
    this.fechar();
  }

  /**
   * O campo pode estar bloqueado por quem o envolve (um `fieldset` desabilitado), sem que o
   * `disabled` do componente saiba: `:disabled` do input enxerga os dois casos.
   */
  private bloqueado(): boolean {
    return this.disabled() || this.campo().nativeElement.matches(':disabled');
  }

  private escolher(value: string): void {
    if (this.bloqueado()) {
      this.fechar();
      return;
    }
    if (this.multiplo()) {
      this.alternarMarcacao(value);
      return;
    }
    this.valueChange.emit(value);
    this.fechar();
  }

  /**
   * A lista fica aberta e o termo volta a vazio, não a "sem busca": o resumo dos marcados
   * atrapalharia a próxima consulta. Na busca externa, os resultados continuam disponíveis
   * para marcar outras opções sem repetir a consulta.
   */
  private alternarMarcacao(value: string): void {
    const marcados = this.values();
    this.valuesChange.emit(
      marcados.includes(value) ? marcados.filter((item) => item !== value) : [...marcados, value],
    );
    this.busca.set('');
  }

  private buscar(termo: string): void {
    this.busca.set(termo);
    if (this.buscaExterna()) this.buscaChange.emit(termo);
  }

  private fechar(): void {
    this.busca.set(null);
    this.destaque.limpar();
    this.aberto.set(false);
  }

  /**
   * Clique fora fecha. Ouvir no documento, e não o `blur` do campo, porque o clique numa
   * opção passa pelo `blur` antes de virar escolha.
   */
  protected aoClicarNoDocumento(alvo: EventTarget | null): void {
    if (!this.aberto()) return;
    if (alvo instanceof Node && this.hospedeiro.nativeElement.contains(alvo)) return;
    this.fechar();
  }
}
