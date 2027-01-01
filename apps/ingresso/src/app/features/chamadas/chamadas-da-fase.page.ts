import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  INGRESSO_BASE_PATH,
  chamadasDaFaseRequest,
  type ChamadaDto,
} from '@uniplus/shared-data/ingresso';
import { formatarDataBr } from '@uniplus/shared-utils';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  EstadoDaLeituraComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { SEM_PROCESSO_PUBLICADO, acharFaseDasChamadas } from './fase-das-chamadas';

/** Chamadas publicadas de uma fase. */
@Component({
  selector: 'ing-chamadas-da-fase',
  standalone: true,
  imports: [RouterLink, EmptyStateComponent, EstadoDaLeituraComponent, PageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chamadas-da-fase.page.html',
})
export class ChamadasDaFasePage {
  readonly processoId = input.required<string>();
  readonly faseChave = input.required<string>();

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  protected readonly podePublicar = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.chamadasPublicar,
  );
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h1');

  protected readonly semProcesso = SEM_PROCESSO_PUBLICADO;
  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: this.titulo,
  });
  private readonly recurso = useApiResource<readonly ChamadaDto[]>(() => {
    const endereco = this.fase.endereco();
    return endereco && chamadasDaFaseRequest(this.basePath, endereco);
  });
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, this.titulo, {
    registro: computed(() => `${this.processoId()}|${this.faseChave()}`),
  });
  protected readonly chamadas = computed(() => this.recurso.data() ?? []);
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');
}
