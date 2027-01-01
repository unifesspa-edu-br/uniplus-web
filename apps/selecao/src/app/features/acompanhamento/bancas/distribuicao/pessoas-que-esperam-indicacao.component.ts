import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDaConvocacaoCodigo,
  resumoDasConvocacoesRequest,
  type AnaliseComBancasDto,
  type LocalDaFase,
  type ResumoDasConvocacoesDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { quantasPessoas } from '../../../lista-de-convocados/quantas-pessoas';

@Component({
  selector: 'sel-pessoas-que-esperam-indicacao',
  standalone: true,
  imports: [FalhaDeLeituraComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status">
      @if (recurso.isLoading()) {
        <ui-spinner spinnerSize="sm" [decorativo]="true" />
        Lendo quantas pessoas esperam a indicação da banca…
      } @else if (texto(); as quantidade) {
        {{ quantidade }} <span class="sr-only">de {{ analise().rotulo }}</span>
      }
    </p>
    <ui-falha-de-leitura
      titulo="Não foi possível ler quantas pessoas esperam a indicação da banca"
      variante="warning"
      [leitura]="leitura"
    />
  `,
})
export class PessoasQueEsperamIndicacaoComponent {
  readonly local = input.required<LocalDaFase>();
  readonly analise = input.required<AnaliseComBancasDto>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  // A conta não muda o pedido; esta leitura faz pedir de novo ao trocá-la.
  protected readonly recurso = useApiResource<ResumoDasConvocacoesDto>(() => {
    void this.usuario.user()?.id;
    return resumoDasConvocacoesRequest(
      this.basePath,
      this.local(),
      this.analise().bancaDeclaradaId,
      {
        chamadaId: null,
        bancaId: null,
        modalidade: null,
        curso: null,
        cidadeDoLocalDeOferta: null,
      },
    );
  });
  private readonly quantidade = computed(
    () =>
      this.recurso
        .data()
        ?.situacoes.find(
          ({ situacao }) => situacao.codigo === SituacaoDaConvocacaoCodigo.ESPERA_INDICACAO,
        )?.quantidade,
  );
  protected readonly texto = computed(() => {
    const quantidade = this.quantidade();
    if (quantidade === undefined) return null;
    if (quantidade === 0) return 'Nenhuma pessoa espera a indicação da banca';
    return `${quantasPessoas(quantidade)} ${quantidade === 1 ? 'espera' : 'esperam'} a indicação da banca`;
  });
  protected readonly leitura = acompanharLeitura({
    falha: computed(
      () =>
        textoDaFalhaDaLeitura(this.recurso, this.problemI18n) ??
        (this.recurso.data() && this.quantidade() === undefined
          ? 'A resposta não contém a situação de espera pela indicação.'
          : null),
    ),
    pendente: this.recurso.isLoading,
    recarregar: () => this.recurso.reler(),
    registro: computed(() => {
      const local = this.local();
      return `${local.processoId}|${local.faseId}|${this.analise().bancaDeclaradaId}`;
    }),
    destino: () => this.host.nativeElement.closest('article')?.querySelector('h5') ?? null,
  });
}
