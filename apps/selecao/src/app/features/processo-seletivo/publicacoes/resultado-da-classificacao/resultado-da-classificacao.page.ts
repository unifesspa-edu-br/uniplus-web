import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { ItemDoResultadoLido } from './item-do-resultado.service';
import { OQueFaltaParaPublicarComponent } from './o-que-falta-para-publicar.component';
import { SituacaoDoResultado } from './situacao-do-resultado.service';

/** O resultado da classificação de um item do edital: o que falta para publicá-lo. */
@Component({
  selector: 'sel-resultado-da-classificacao',
  standalone: true,
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    OQueFaltaParaPublicarComponent,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [SituacaoDoResultado, ItemDoResultadoLido],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultado-da-classificacao.page.html',
})
export class ResultadoDaClassificacaoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();

  private readonly permissoes = inject(PermissoesService);
  protected readonly situacao = inject(SituacaoDoResultado);
  protected readonly itemLido = inject(ItemDoResultadoLido);

  protected readonly podeConfigurar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosConfigurar),
  );
  protected readonly leitura = acompanharLeitura({
    falha: this.situacao.falhaDaConferencia,
    pendente: this.situacao.conferindo,
    recarregar: () => void this.situacao.conferir(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });
  protected readonly leituraDoItem = acompanharLeitura({
    falha: this.itemLido.falha,
    pendente: this.itemLido.lendo,
    recarregar: () => void this.itemLido.reler(),
    destino: () => document.getElementById('resultado-falta-titulo'),
  });

  constructor() {
    effect(() => {
      const item = { processoSeletivoId: this.id(), produtoId: this.produtoId() };
      untracked(() => {
        void this.situacao.abrir(item);
        void this.itemLido.abrir(item);
      });
    });
  }
}
