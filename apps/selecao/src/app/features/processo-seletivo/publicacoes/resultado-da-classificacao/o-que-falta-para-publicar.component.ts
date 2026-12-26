import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

/** Em que pé a publicação está, segundo a API: a exigência dela e o que ainda falta. */
export type VistaDaPublicacao =
  | 'configuracao-incompleta'
  | 'sem-calculo'
  | 'publicado'
  | 'liberado'
  | 'falta';

const ATUALIZADA = 'Conferência atualizada';

/** O que o leitor de tela ouve quando a nova conferência chega. */
function desfechoDaConferencia(dados: ImpedimentosDaPublicacaoDto): string {
  const DESFECHOS: Record<VistaDaPublicacao, string> = {
    publicado: 'este resultado já foi publicado neste ciclo',
    liberado: 'o cálculo e o documento não impedem a publicação',
    falta: 'ainda há o que resolver antes de publicar',
    'sem-calculo': dados.exigencia.rotulo,
    'configuracao-incompleta': dados.exigencia.rotulo,
  };
  return `${ATUALIZADA}: ${DESFECHOS[vistaDaPublicacao(dados)]}.`;
}

export function vistaDaPublicacao(dados: ImpedimentosDaPublicacaoDto): VistaDaPublicacao {
  const exigencia = dados.exigencia.codigo;
  const faltam = dados.impedimentosDaPrimeiraPublicacao;
  // A lista nula diz que o item já foi publicado no ciclo; a vazia, que nada deste passo impede.
  if (faltam === null) return 'publicado';
  if (exigencia === ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA) {
    return 'configuracao-incompleta';
  }
  if (exigencia === ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA) return 'sem-calculo';
  return faltam.length === 0 ? 'liberado' : 'falta';
}

@Component({
  selector: 'sel-o-que-falta-para-publicar',
  standalone: true,
  imports: [AlertComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './o-que-falta-para-publicar.component.html',
  styleUrl: './o-que-falta-para-publicar.component.css',
})
export class OQueFaltaParaPublicarComponent {
  readonly impedimentos = input.required<ImpedimentosDaPublicacaoDto>();
  readonly processoId = input.required<string>();
  /** Só quem configura o processo abre a retificação. */
  readonly podeConfigurar = input(false);
  readonly vencida = input(false);
  readonly conferindo = input(false);
  /** Há uma conferência ou um pedido de geração em curso. */
  readonly ocupado = input(false);
  readonly conferirDeNovo = output<void>();

  protected readonly vista = computed(() => vistaDaPublicacao(this.impedimentos()));
  /** O cálculo e a publicação informam listas próprias: a tela mostra as duas, sem repetir. */
  protected readonly pendencias = computed(() => {
    const { causas, impedimentosDaPrimeiraPublicacao } = this.impedimentos();
    const todas = [...causas, ...(impedimentosDaPrimeiraPublicacao ?? [])];
    return [...new Set(todas.map((causa) => causa.mensagem))];
  });
  protected readonly conferidoEm = computed(() =>
    formatarDataBr(this.impedimentos().conferidoEm, 'datetime'),
  );
  private readonly leitura = linkedSignal<
    { conferindo: boolean; dados: ImpedimentosDaPublicacaoDto },
    string
  >({
    source: () => ({ conferindo: this.conferindo(), dados: this.impedimentos() }),
    computation: ({ conferindo, dados }, anterior) => {
      if (conferindo) return 'Conferindo de novo…';
      const chegou = anterior !== undefined && anterior.source.dados !== dados;
      return chegou ? desfechoDaConferencia(dados) : '';
    },
  });
  protected readonly anuncio = computed(() => {
    if (this.ocupado() && !this.conferindo()) {
      return 'Aguarde o pedido do documento terminar.';
    }
    if (!this.conferindo() && this.vencida()) {
      return 'Esta conferência pode estar desatualizada. Confira de novo.';
    }
    return this.leitura();
  });
}
