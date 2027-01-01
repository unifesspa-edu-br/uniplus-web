import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasRequest,
  type AnalisesComBancasDto,
  type BancaParaORecursoDto,
  type RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';

import { descricaoDaBanca } from '../indicacao/descricao-da-banca';
import { horarioPorExtenso } from '../cadastro/analises-na-tela';
import { SEM_PERIODO } from '../cadastro/periodo-do-cronograma';

@Component({
  selector: 'sel-indicacao-da-banca-do-recurso',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicacao-da-banca-do-recurso.component.html',
})
export class IndicacaoDaBancaDoRecursoComponent {
  readonly recurso = input.required<RecursoSemBancaDto>();
  readonly faseId = input.required<string>();
  readonly descricao = input.required<string>();
  readonly confirmar = output<string>();
  readonly cancelar = output<void>();
  protected readonly escolhida = signal<string | null>(null);
  protected readonly confirmando = signal(false);
  protected readonly horarioPorExtenso = horarioPorExtenso;
  protected readonly semPeriodo = SEM_PERIODO;
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly injector = inject(Injector);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  protected readonly analises = useApiResource<AnalisesComBancasDto>(() =>
    analisesComBancasRequest(this.basePath, {
      processoId: this.recurso().processoId,
      faseId: this.faseId(),
    }),
  );
  protected readonly bancaEscolhida = computed(() =>
    this.recurso().bancas.find((banca) => banca.bancaId === this.escolhida() && banca.podeReceber),
  );

  constructor() {
    afterNextRender(() => this.titulo().nativeElement.focus(), { injector: this.injector });
  }

  protected integrantes(banca: BancaParaORecursoDto): string | null {
    if (!banca.podeReceber || banca.bancaId === this.recurso().bancaDoParecer?.bancaId) return null;
    const encontrada = this.analises
      .data()
      ?.analises.flatMap((analise) => analise.bancas)
      .find((item) => item.bancaId === banca.bancaId);
    return encontrada ? descricaoDaBanca(encontrada) : null;
  }

  protected concluir(): void {
    const banca = this.bancaEscolhida();
    if (banca) this.confirmar.emit(banca.bancaId);
  }

  protected mudarEtapa(confirmando: boolean): void {
    if (confirmando && !this.bancaEscolhida()) return;
    this.confirmando.set(confirmando);
    afterNextRender(() => this.titulo().nativeElement.focus(), { injector: this.injector });
  }
}
