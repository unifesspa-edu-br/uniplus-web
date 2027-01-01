import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { mensagemDaFalha } from '../leitura';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { PartesDoEnvioComponent } from './partes-do-envio.component';
import { formatarTotal } from './resultado-do-lote';
import { partesRecebidasDoEnvio, situacaoDaEdicao, situacaoDoEnvio } from './rotulos-do-envio';
import { ultimoEnvio } from './situacao-do-envio';

/**
 * Os envios gerados da edição, cada um registrado, com o retorno recebido de suas partes. O último
 * envio decide a situação da edição e oferece as partes para baixar.
 */
@Component({
  selector: 'sel-historico-de-envios',
  standalone: true,
  imports: [
    DateBrPipe,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    PartesDoEnvioComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './historico-de-envios.component.html',
  styleUrl: './compartilhado.css',
})
export class HistoricoDeEnviosComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly notas = inject(NotasDoEnemDoProcesso);
  protected readonly total = formatarTotal;
  protected readonly partesRecebidas = partesRecebidasDoEnvio;
  protected readonly situacaoDaEdicao = situacaoDaEdicao;
  protected readonly situacaoDoEnvio = situacaoDoEnvio;
  protected readonly ultimoEnvio = computed(() => {
    const envios = this.notas.envios();
    return envios.estado === 'lido' ? ultimoEnvio(envios.dados) : null;
  });
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.notas.envios())),
    pendente: this.notas.relendoEnvios,
    recarregar: () => void this.notas.recarregarEnvios(),
    registro: this.notas.processoId,
    destino: () => this.host.nativeElement.querySelector('h3'),
  });
}
