import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
  chamadaDetalhadaRequest,
  type ChamadaDetalhadaDto,
} from '@uniplus/shared-data/ingresso';
import { formatarDataBr } from '@uniplus/shared-utils';
import {
  PageHeaderComponent,
  EstadoDaLeituraComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { AdiarChamadaDialogComponent } from './adiar-chamada-dialog.component';
import { AdiamentosDaChamadaComponent } from './adiamentos-da-chamada.component';
import { AvisoDasBancasComponent } from './aviso-das-bancas.component';
import { AvisosDaPublicacao } from './avisos-da-publicacao';
import { ConvocadosDaChamadaComponent } from './convocados-da-chamada.component';
import { SEM_PROCESSO_PUBLICADO, acharFaseDasChamadas } from './fase-das-chamadas';
import { acompanharInstante } from './instante-passado';

/** Uma chamada publicada: período de envio, adiamentos e convocados. */
@Component({
  selector: 'ing-chamada-detalhe',
  standalone: true,
  imports: [
    RouterLink,
    AdiamentosDaChamadaComponent,
    AdiarChamadaDialogComponent,
    AvisoDasBancasComponent,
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
  protected readonly podeAdiar = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.chamadasPublicar,
  );

  private readonly avisosDaPublicacao = inject(AvisosDaPublicacao);
  /** Só há o que mostrar logo depois de publicar. */
  protected readonly avisos = computed(() => this.avisosDaPublicacao.daChamada(this.chamadaId()));

  protected readonly semProcesso = SEM_PROCESSO_PUBLICADO;
  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: this.titulo,
  });
  private readonly recurso = useApiResource<ChamadaDetalhadaDto>(() => {
    const endereco = this.fase.endereco();
    return endereco && chamadaDetalhadaRequest(this.basePath, endereco, this.chamadaId());
  });
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, this.titulo, {
    registro: computed(() => `${this.processoId()}|${this.faseChave()}|${this.chamadaId()}`),
  });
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
  protected readonly envioEncerrado = acompanharInstante(() => this.chamada()?.fimDoEnvio);
  protected readonly recarregar = () => this.recurso.reler();
  protected readonly instante = (valor: string) => formatarDataBr(valor, 'datetime');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.avisosDaPublicacao.descartar());
  }
}
