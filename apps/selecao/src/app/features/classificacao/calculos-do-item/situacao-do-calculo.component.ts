import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  MotivoDaDesatualizacaoDoCalculoCodigo,
  SELECAO_BASE_PATH,
  situacaoDaClassificacaoRequest,
  type ItemDaClassificacao,
  type SituacaoDaClassificacaoDoItem,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EstadoDaLeituraComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { AtalhosDasPendenciasComponent } from './atalhos-das-pendencias.component';

/**
 * Se há cálculo e se ele ainda serve. A API pode demorar, porque relê as inscrições: a leitura sai
 * ao abrir, depois de um pedido de cálculo e quando a pessoa pede, nunca sozinha.
 */
@Component({
  selector: 'sel-situacao-do-calculo',
  standalone: true,
  imports: [
    AlertComponent,
    AtalhosDasPendenciasComponent,
    EstadoDaLeituraComponent,
    IndisponivelPeloMotivoDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacao-do-calculo.component.html',
  styleUrl: './situacao-do-calculo.component.css',
})
export class SituacaoDoCalculoComponent {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');

  readonly item = input.required<ItemDaClassificacao>();
  /** Sobe a cada pedido de cálculo respondido: a situação lida antes dele já não vale. */
  readonly versao = input(0);

  private readonly recurso = useApiResource<SituacaoDaClassificacaoDoItem>(() => {
    this.versao();
    return situacaoDaClassificacaoRequest(this.item(), this.basePath);
  });
  protected readonly lendo = this.recurso.isLoading;
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.area()?.nativeElement,
    { registro: computed(() => `${this.item().processoId}|${this.item().produtoId}`) },
  );

  protected readonly vista = computed(() => {
    const resultado = this.recurso.value();
    if (!resultado?.ok) return null;
    const { causas, conferidoEm } = resultado.data;
    return {
      ...resultado.data,
      causas: causas ?? [],
      haPendencia:
        resultado.data.motivo?.codigo === MotivoDaDesatualizacaoDoCalculoCodigo.DADOS_COM_PENDENCIA,
      codigos: (causas ?? []).map((causa) => causa.codigo),
      conferidaEm: instanteLegivel(conferidoEm),
    };
  });

  protected atualizar(): void {
    if (this.lendo()) return;
    this.recurso.reload();
  }
}
