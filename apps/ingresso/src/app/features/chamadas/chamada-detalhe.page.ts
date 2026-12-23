import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  INGRESSO_BASE_PATH,
  chamadaDetalhadaRequest,
  type ChamadaDetalhadaDto,
} from '@uniplus/shared-data/ingresso';
import { formatarDataBr } from '@uniplus/shared-utils';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';
import { AdiamentosDaChamadaComponent } from './adiamentos-da-chamada.component';
import { ConvocadosDaChamadaComponent } from './convocados-da-chamada.component';
import { EstadoDaLeituraComponent } from './estado-da-leitura.component';
import { acharFaseDasChamadas } from './fase-das-chamadas';
import { acompanharLeituraDaTela } from './leitura-da-tela';

/** Uma chamada publicada: período de envio, adiamentos e convocados. */
@Component({
  selector: 'ing-chamada-detalhe',
  standalone: true,
  imports: [
    RouterLink,
    AdiamentosDaChamadaComponent,
    ConvocadosDaChamadaComponent,
    EstadoDaLeituraComponent,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chamada-detalhe.page.html',
})
export class ChamadaDetalhePage {
  readonly processoId = input.required<string>();
  readonly faseChave = input.required<string>();
  readonly chamadaId = input.required<string>();

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h1');

  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: this.titulo,
  });
  private readonly recurso = useApiResource<ChamadaDetalhadaDto>(() => {
    const endereco = this.fase.endereco();
    return endereco && chamadaDetalhadaRequest(this.basePath, endereco, this.chamadaId());
  });
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, this.titulo);
  protected readonly chamada = this.recurso.data;
  protected readonly cabecalho = computed(() => {
    const lida = this.chamada();
    return lida ? `${lida.numero}ª chamada` : 'Chamada';
  });
  protected readonly convocacoes = computed(() => {
    const endereco = this.fase.endereco();
    return endereco && { ...endereco, chamadaId: this.chamadaId() };
  });
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');
}
