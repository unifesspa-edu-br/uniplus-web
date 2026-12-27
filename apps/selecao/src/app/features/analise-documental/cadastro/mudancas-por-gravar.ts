import { computed, signal } from '@angular/core';

export type PorChave<T> = Readonly<Partial<Record<string, T>>>;

/** O valor novo de cada item mudado; nulo retira o que está gravado. */
export type Mudancas<T> = Readonly<Record<string, T | null>>;

/** O motivo de cada item que o último envio não gravou. */
export type FalhasDaGravacao = Readonly<Record<string, string>>;

interface FalhaDoItem {
  readonly motivo: string;
  /** Recusado ou em conflito; sem resposta do servidor, o item continua valendo como está. */
  readonly exigeAcao: boolean;
}

/** Como anda a gravação de um item. */
export type SituacaoDaGravacao =
  | { readonly situacao: 'gravada' | 'gravando' | 'por-gravar' }
  | { readonly situacao: 'falha'; readonly motivo: string };

export function podeDescartarAlteracao(situacao: SituacaoDaGravacao | undefined): boolean {
  return situacao?.situacao === 'falha' || situacao?.situacao === 'por-gravar';
}

function comAsMudancas<T>(gravado: PorChave<T>, mudancas: Mudancas<T>): PorChave<T> {
  const retiradas = new Set(Object.keys(mudancas).filter((chave) => mudancas[chave] === null));
  const juntos = Object.entries({ ...gravado, ...mudancas });
  return Object.fromEntries(juntos.filter(([chave]) => !retiradas.has(chave))) as PorChave<T>;
}

function somenteAsChaves<T>(
  campos: Readonly<Record<string, T>>,
  permitida: (chave: string) => boolean,
): Readonly<Record<string, T>> {
  return Object.fromEntries(Object.entries(campos).filter(([chave]) => permitida(chave)));
}

/** O que as telas leem das mudanças; mudar passa por quem as grava. */
export type LeituraDasMudancas<T> = Pick<
  MudancasPorGravar<T>,
  'gravado' | 'porGravar' | 'emTela' | 'situacoes' | 'exigemAcao' | 'semItem'
>;

/**
 * O que a pessoa mudou e ainda não está gravado, item a item. Não envia nada: quem grava informa o
 * começo e o desfecho de cada envio. A mudança igual ao gravado sai sozinha, salvo enquanto o que
 * está no servidor não é conhecido, com o item em envio ou à espera de leitura.
 */
export class MudancasPorGravar<T> {
  private readonly gravadoNoServidor = signal<PorChave<T>>({});
  private readonly mudancas = signal<Mudancas<T>>({});
  private readonly falhas = signal<Readonly<Record<string, FalhaDoItem>>>({});
  private readonly emEnvio = signal<Mudancas<T>>({});
  private readonly semItemNoCadastro = signal<PorChave<T>>({});
  private semResposta: Mudancas<T> = {};

  readonly gravado = this.gravadoNoServidor.asReadonly();
  readonly porGravar = this.mudancas.asReadonly();
  /** O que foi escrito para um item que saiu do cadastro: não se grava mais, só se mostra. */
  readonly semItem = this.semItemNoCadastro.asReadonly();
  /** O gravado com as mudanças que a pessoa fez por cima. */
  readonly emTela = computed(() => comAsMudancas(this.gravadoNoServidor(), this.mudancas()));
  readonly pendente = computed(() => Object.keys(this.mudancas()).length > 0);
  readonly temFalha = computed(() => Object.keys(this.falhas()).length > 0);
  /** As mudanças que só a pessoa resolve, gravando de novo, alterando ou descartando. */
  readonly exigemAcao = computed(() =>
    Object.entries(this.falhas()).flatMap(([chave, { exigeAcao }]) => (exigeAcao ? [chave] : [])),
  );
  readonly situacoes = computed<PorChave<SituacaoDaGravacao>>(() =>
    Object.fromEntries(Object.keys(this.mudancas()).map((chave) => [chave, this.situacao(chave)])),
  );

  constructor(private readonly iguais: (a: T, b: T) => boolean = Object.is) {}

  mudar(chave: string, valor: T | null): void {
    this.falhas.update((falhas) => somenteAsChaves(falhas, (outra) => outra !== chave));
    this.mudancas.update((atuais) => ({ ...atuais, [chave]: valor }));
    this.tirarOQueJaEstaGravado();
  }

  /** Volta ao que está gravado. */
  desfazer(chave: string): void {
    this.mudancas.update((atuais) => somenteAsChaves(atuais, (outra) => outra !== chave));
    this.tirarOQueJaEstaGravado();
  }

  /** O que falhou só volta a ser enviado por ação da pessoa. */
  aEnviar(): Mudancas<T> {
    const falhas = this.falhas();
    return somenteAsChaves(this.mudancas(), (chave) => falhas[chave] === undefined);
  }

  permitirOQueFalhou(): void {
    this.falhas.set({});
  }

  /** O que vai no envio que começa. */
  comecarEnvio(): Mudancas<T> {
    this.emEnvio.set(this.aEnviar());
    return this.emEnvio();
  }

  confirmarEnvio(): void {
    const enviadas = this.emEnvio();
    this.emEnvio.set({});
    this.gravadoNoServidor.update((gravado) => comAsMudancas(gravado, enviadas));
    this.tirarOQueJaEstaGravado();
  }

  /**
   * O servidor não gravou nada do envio; falham os itens informados, menos o que a pessoa mudou
   * depois de enviar: o motivo é do valor anterior.
   */
  recusarEnvio(falhas: FalhasDaGravacao): void {
    const enviadas = this.emEnvio();
    this.emEnvio.set({});
    const doValorAtual = Object.entries(falhas)
      .filter(([chave]) => chave in enviadas)
      .filter(([chave]) => this.mesmo(enviadas[chave], this.mudancas()[chave]))
      .map(([chave, motivo]) => [chave, { motivo, exigeAcao: true }]);
    this.falhas.update((atuais) => ({ ...atuais, ...Object.fromEntries(doValorAtual) }));
    this.tirarOQueJaEstaGravado();
  }

  /** O envio pode ter sido gravado: só a próxima leitura diz. Até a pessoa agir, tudo espera. */
  esperarLeitura(motivo: string): void {
    this.semResposta = this.emEnvio();
    this.falharTudo({ motivo, exigeAcao: false });
  }

  pararTudo(motivo: string): void {
    this.falharTudo({ motivo, exigeAcao: true });
  }

  /**
   * Recebe o que o servidor tem. Responde se é o que se esperava: o último gravado que se conhecia,
   * com o que foi no envio sem resposta.
   */
  receberGravado(gravado: PorChave<T>, existentes: ReadonlySet<string>): boolean {
    const esperado = comAsMudancas(this.gravadoNoServidor(), this.semResposta);
    this.semResposta = {};
    this.gravadoNoServidor.set(gravado);
    this.separarOQueNaoTemItem(existentes);
    this.tirarOQueJaEstaGravado();
    const chaves = Object.keys({ ...esperado, ...gravado });
    return chaves.every((chave) => this.mesmo(esperado[chave], gravado[chave]));
  }

  /** Outro comando gravou tudo o que estava em tela. */
  confirmarTudo(): void {
    this.recomecarCom(this.emTela());
  }

  descartar(): void {
    this.recomecarCom({});
    this.semItemNoCadastro.set({});
  }

  private recomecarCom(gravado: PorChave<T>): void {
    this.gravadoNoServidor.set(gravado);
    this.mudancas.set({});
    this.falhas.set({});
    this.emEnvio.set({});
    this.semResposta = {};
  }

  /** A retirada de um item que já saiu não deixa nada a guardar. */
  private separarOQueNaoTemItem(existentes: ReadonlySet<string>): void {
    const semItem = somenteAsChaves(
      this.mudancas(),
      (chave) => !existentes.has(chave) && this.mudancas()[chave] !== null,
    ) as PorChave<T>;
    this.semItemNoCadastro.update((atuais) => ({ ...atuais, ...semItem }));
    this.mudancas.update((atuais) => somenteAsChaves(atuais, (chave) => existentes.has(chave)));
  }

  private mesmo(a: T | null | undefined, b: T | null | undefined): boolean {
    const nenhum = (a ?? null) === null && (b ?? null) === null;
    return nenhum || (a != null && b != null && this.iguais(a, b));
  }

  /** O item que já esperava a pessoa mantém o motivo próprio. */
  private falharTudo(falha: FalhaDoItem): void {
    const jaEsperavam = somenteAsChaves(this.falhas(), (chave) => this.falhas()[chave].exigeAcao);
    const todas = Object.keys(this.mudancas()).map((chave) => [chave, falha]);
    this.emEnvio.set({});
    this.falhas.set({ ...Object.fromEntries(todas), ...jaEsperavam });
    this.tirarOQueJaEstaGravado();
  }

  private situacao(chave: string): SituacaoDaGravacao {
    if (chave in this.emEnvio()) return { situacao: 'gravando' };
    const falha = this.falhas()[chave];
    return falha ? { situacao: 'falha', motivo: falha.motivo } : { situacao: 'por-gravar' };
  }

  private tirarOQueJaEstaGravado(): void {
    const gravado = this.gravadoNoServidor();
    const desconhecidas = new Set([
      ...Object.keys(this.emEnvio()),
      ...Object.keys(this.semResposta),
    ]);
    this.mudancas.update((atuais) =>
      somenteAsChaves(
        atuais,
        (chave) => desconhecidas.has(chave) || !this.mesmo(atuais[chave], gravado[chave]),
      ),
    );
    this.falhas.update((falhas) => somenteAsChaves(falhas, (chave) => chave in this.mudancas()));
  }
}
