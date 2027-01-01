import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

import { desfechoDe } from './carga-do-recurso';
import { lerNaPagina } from './leitura-da-pagina';
import { prazoNaLista } from './prazo-na-lista';
import { caminhoDaVersao } from './caminhos-do-recurso';

/** Os prazos de recurso que dizem respeito à inscrição da pessoa, com o que ela pode fazer em cada um. */
@Component({
  selector: 'ptl-recursos-da-inscricao-page',
  imports: [
    AlertComponent,
    DadoDirective,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recursos-da-inscricao.page.html',
  styleUrl: './recursos.css',
})
export class RecursosDaInscricaoPage {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly processoId = input.required<string>();

  protected readonly leitura = lerNaPagina({
    parametros: () => this.processoId(),
    ler: (processoId) => this.api.listar(processoId).pipe(map(desfechoDe)),
    registro: computed(() => this.processoId()),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  protected readonly prazos = computed(
    () =>
      this.leitura.dado()?.map((r) => ({
        ...prazoNaLista(this.processoId(), r),
        comprovante: r.recurso
          ? caminhoDaVersao(
              { processoSeletivoId: this.processoId(), prazoDeRecursoId: r.prazoDeRecursoId },
              r.recurso.versaoAtual,
            )
          : null,
      })) ?? null,
  );
}
