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
import { RELOGIO } from '@uniplus/shared-core/relogio';
import {
  INGRESSO_BASE_PATH,
  chamadaDetalhadaRequest,
  type ChamadaDetalhadaDto,
} from '@uniplus/shared-data/ingresso';
import { formatarDataBr } from '@uniplus/shared-utils';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';
import { AdiarChamadaDialogComponent } from './adiar-chamada-dialog.component';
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
    AdiarChamadaDialogComponent,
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
  private readonly relogio = inject(RELOGIO);
  protected readonly podeAdiar = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.chamadasPublicar,
  );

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
  /** Terminado o envio, o fim não se adia mais. */
  protected readonly envioEncerrado = computed(() => {
    const lida = this.chamada();
    return lida !== undefined && lida !== null && new Date(lida.fimDoEnvio) <= this.relogio();
  });
  protected readonly recarregar = () => this.recurso.reload();
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');
}
