import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  INGRESSO_BASE_PATH,
  convocacoesDaChamadaRequest,
  type ConvocacaoDaChamadaDto,
  type FaseDeChamadas,
} from '@uniplus/shared-data/ingresso';
import { PagerComponent, EstadoDaLeituraComponent } from '@uniplus/shared-ui/components';
import { acompanharListaNaTela } from './lista-na-tela';

/** Convocados de uma chamada publicada, para quem pode consultá-los. */
@Component({
  selector: 'ing-convocados-da-chamada',
  standalone: true,
  imports: [EstadoDaLeituraComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-chamada.component.html',
})
export class ConvocadosDaChamadaComponent {
  readonly chamada = input.required<FaseDeChamadas & { readonly chamadaId: string }>();

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly podeVer = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.convocacoesConsultar,
  );
  protected readonly lista = new ListaPorCursor<ConvocacaoDaChamadaDto>({
    escopo: computed(() => (this.podeVer ? this.chamada().chamadaId : null)),
    pedido: (pagina) => convocacoesDaChamadaRequest(this.chamada(), this.basePath, pagina),
  });
  protected readonly tela = acompanharListaNaTela(this.lista, () =>
    this.elemento.nativeElement.querySelector('h2'),
  );
}
