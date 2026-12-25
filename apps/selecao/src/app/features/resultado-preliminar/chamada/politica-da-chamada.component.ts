import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  camposDeDivulgacaoRequest,
  type CampoDivulgacaoDto,
  type ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import { EstadoDaLeituraComponent, acompanharLeituraDaTela } from '@uniplus/shared-ui/components';

import { politicaParaConfirmar } from '../../processo-seletivo/publicacoes/previstos-do-edital';

/** Os dados das pessoas candidatas que o edital permite mostrar no resultado, só para leitura. */
@Component({
  selector: 'sel-politica-da-chamada',
  standalone: true,
  imports: [EstadoDaLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './politica-da-chamada.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class PoliticaDaChamadaComponent {
  readonly politica = input.required<ConferenciaDoResultadoPreliminar['politicaDeDivulgacao']>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly recurso = useApiResource<readonly CampoDivulgacaoDto[]>(() =>
    camposDeDivulgacaoRequest(this.basePath),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.elemento.nativeElement,
  );
  protected readonly divulgacao = computed(() => {
    const resposta = this.recurso.value();
    return resposta?.ok ? politicaParaConfirmar(this.politica(), resposta.data) : null;
  });
}
