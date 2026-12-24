import { computed, linkedSignal, type Signal } from '@angular/core';
import type { ConvocacaoDaAnaliseDto } from '@uniplus/shared-data/selecao';

/** O que a API aceita indicar num envio. */
export const MAXIMO_POR_ENVIO = 100;

type Marcadas = ReadonlyMap<string, ConvocacaoDaAnaliseDto>;

/**
 * Quem está selecionado para indicar. A seleção atravessa páginas e releituras, é de uma chamada
 * por vez e só se desfaz por quem a fez, pela indicação ou pela recusa; outra conta ou análise
 * começa sem ninguém.
 */
export class SelecaoDePessoas {
  private readonly marcadas = linkedSignal<string, Marcadas>({
    source: () => this.escopo(),
    computation: () => new Map<string, ConvocacaoDaAnaliseDto>(),
  });

  readonly selecionadas = computed(() => [...this.marcadas().values()]);
  readonly chamada = computed(() => this.selecionadas()[0]?.chamada ?? null);
  readonly cheia = computed(() => this.marcadas().size >= MAXIMO_POR_ENVIO);
  /** A chamada que "selecionar todas" alcança: a já escolhida ou a primeira da página. */
  readonly chamadaDaPagina = computed(() => this.chamada() ?? this.pessoas()[0]?.chamada ?? null);
  private readonly alvo = computed(() =>
    this.pessoas().filter((pessoa) => pessoa.chamada.id === this.chamadaDaPagina()?.id),
  );
  readonly todas = computed(
    () =>
      this.alvo().length > 0 && this.alvo().every((pessoa) => this.marcada(pessoa.convocacaoId)),
  );
  /** Falso quando "selecionar todas" não marcaria nem desmarcaria ninguém da página. */
  readonly alcancaAlguem = computed(() => this.alvo().some((pessoa) => this.disponivel(pessoa)));
  readonly parcial = computed(
    () => !this.todas() && this.alvo().some((pessoa) => this.marcada(pessoa.convocacaoId)),
  );

  /** `pessoas` são as da página em tela que podem ser indicadas. */
  constructor(
    private readonly pessoas: Signal<readonly ConvocacaoDaAnaliseDto[]>,
    private readonly escopo: Signal<string>,
  ) {}

  marcada(convocacaoId: string): boolean {
    return this.marcadas().has(convocacaoId);
  }

  deOutraChamada({ chamada }: ConvocacaoDaAnaliseDto): boolean {
    const escolhida = this.chamada();
    return escolhida !== null && escolhida.id !== chamada.id;
  }

  disponivel(pessoa: ConvocacaoDaAnaliseDto): boolean {
    return this.marcada(pessoa.convocacaoId) || (!this.deOutraChamada(pessoa) && !this.cheia());
  }

  marcar(pessoa: ConvocacaoDaAnaliseDto, marcada: boolean): void {
    if (!marcada) return this.desmarcar([pessoa.convocacaoId]);
    if (!this.disponivel(pessoa)) return;
    this.marcadas.set(new Map(this.marcadas()).set(pessoa.convocacaoId, pessoa));
  }

  desmarcar(convocacaoIds: readonly string[]): void {
    const restantes = new Map(this.marcadas());
    convocacaoIds.forEach((convocacaoId) => restantes.delete(convocacaoId));
    this.marcadas.set(restantes);
  }

  marcarTodas(marcadas: boolean): void {
    const alvo = this.alvo();
    if (!marcadas) return this.desmarcar(alvo.map((pessoa) => pessoa.convocacaoId));
    const todas = new Map(this.marcadas());
    for (const pessoa of alvo) {
      if (todas.size < MAXIMO_POR_ENVIO) todas.set(pessoa.convocacaoId, pessoa);
    }
    this.marcadas.set(todas);
  }

  limpar(): void {
    this.marcadas.set(new Map());
  }
}
