import { computed, linkedSignal, type Signal } from '@angular/core';
import {
  SituacaoDaConvocacaoCodigo,
  type ConsultaDasConvocacoes,
  type FiltrosDoResumo,
} from '@uniplus/shared-data/selecao';
import { buscaAposPausaNaDigitacao } from '@uniplus/shared-ui/components';

/** O que a API aceita como termo da busca. */
export const MINIMO_DA_BUSCA = 3;
export const MAXIMO_DA_BUSCA = 100;

export type CampoDoFiltro =
  | 'chamadaId'
  | 'situacao'
  | 'bancaId'
  | 'modalidade'
  | 'curso'
  | 'cidadeDoLocalDeOferta'
  | 'tipoDeDeficiencia';

type Escolhidos = Partial<Record<CampoDoFiltro, string>>;

interface Digitacao {
  readonly digitada: string;
  readonly pausada: string;
}

function situacaoConhecida(valor: string | null): SituacaoDaConvocacaoCodigo | null {
  return Object.values(SituacaoDaConvocacaoCodigo).find((codigo) => codigo === valor) ?? null;
}

/** A busca e os filtros da relação. Outra conta ou análise começa sem nenhum. */
export class FiltrosDaRelacao {
  private readonly escolhidos = linkedSignal<string, Escolhidos>({
    source: () => this.escopo(),
    computation: () => ({}),
  });
  /** O que está escrito no campo da busca. */
  readonly digitada = linkedSignal<string, string>({
    source: () => this.escopo(),
    computation: () => '',
  });
  private readonly pausada = buscaAposPausaNaDigitacao(computed(() => this.digitada()));

  /**
   * O termo que se envia. Apagar vale na hora, e depois disso o termo anterior não volta: só vale a
   * pausa nova, ou a que repete o que está escrito.
   */
  readonly busca = linkedSignal<Digitacao, string>({
    source: () => ({ digitada: this.digitada().trim(), pausada: this.pausada() }),
    computation: ({ digitada, pausada }, anterior) => {
      if (digitada.length < MINIMO_DA_BUSCA) return '';
      const mudou = digitada === pausada || pausada !== anterior?.source.pausada;
      if (!mudou) return anterior?.value ?? '';
      return pausada.length < MINIMO_DA_BUSCA ? '' : pausada;
    },
  });

  readonly doResumo = computed<FiltrosDoResumo>(
    () => ({
      chamadaId: this.valor('chamadaId'),
      bancaId: this.valor('bancaId'),
      modalidade: this.valor('modalidade'),
      curso: this.valor('curso'),
      cidadeDoLocalDeOferta: this.valor('cidadeDoLocalDeOferta'),
    }),
    { equal: (antes, depois) => JSON.stringify(antes) === JSON.stringify(depois) },
  );

  readonly consulta = computed<ConsultaDasConvocacoes>(() => ({
    ...this.doResumo(),
    analiseId: this.analiseId(),
    situacao: situacaoConhecida(this.valor('situacao')),
    tipoDeDeficiencia: this.valor('tipoDeDeficiencia'),
    busca: this.busca() || null,
  }));

  readonly emUso = computed(() => this.busca() !== '' || Object.keys(this.escolhidos()).length > 0);

  /** As quantidades por situação não seguem a situação, a busca nem a deficiência. */
  readonly foraDasQuantidades = computed(
    () =>
      this.busca() !== '' ||
      this.valor('situacao') !== null ||
      this.valor('tipoDeDeficiencia') !== null,
  );

  constructor(
    private readonly escopo: Signal<string>,
    private readonly analiseId: Signal<string>,
  ) {}

  valor(campo: CampoDoFiltro): string | null {
    return this.escolhidos()[campo] ?? null;
  }

  definir(campo: CampoDoFiltro, valor: string | null): void {
    const escolhidos = { ...this.escolhidos() };
    if (valor) escolhidos[campo] = valor;
    else delete escolhidos[campo];
    this.escolhidos.set(escolhidos);
  }

  limpar(): void {
    this.escolhidos.set({});
    this.digitada.set('');
  }
}
