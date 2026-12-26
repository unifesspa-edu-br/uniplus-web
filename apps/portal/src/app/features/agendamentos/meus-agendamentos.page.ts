import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  DadoDirective,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { AgendamentosService, type AgendaDaPessoa } from './agendamentos.service';

@Component({
  selector: 'ptl-meus-agendamentos-page',
  standalone: true,
  imports: [
    DadoDirective,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [AgendamentosService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './meus-agendamentos.page.html',
  host: { class: 'ptl-page' },
})
export class MeusAgendamentosPage {
  private readonly agendamentos = inject(AgendamentosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly consulta = rxResource({ stream: () => this.agendamentos.consultar() });
  /** A última agenda lida fica na tela enquanto a nova consulta corre ou quando ela falha. */
  protected readonly agenda = linkedSignal<
    AgendaDaPessoa | null | undefined,
    AgendaDaPessoa | null
  >({
    source: () => this.consulta.value(),
    computation: (atual, anterior) => atual ?? anterior?.value ?? null,
  });
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => mensagemDaFalha(this.consulta.value())),
    pendente: this.consulta.isLoading,
    recarregar: () => this.consulta.reload(),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  /** Sem a lista de inscrições, nada do que está em vista foi confirmado. */
  protected readonly semResposta = computed(() => this.consulta.value() === null);
  protected readonly resumo = computed(() => resumoDaLista(this.agenda()?.sessoes.length ?? 0));
}

function mensagemDaFalha(consulta: AgendaDaPessoa | null | undefined): string | null {
  if (consulta === undefined) return null;
  if (consulta === null) return 'Não recebemos a resposta sobre os seus agendamentos.';
  if (consulta.recusada) return 'Não foi possível consultar os seus agendamentos.';
  const processos = consulta.processosSemResposta;
  if (processos.length === 0) return null;
  const nomes = new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(processos);
  return `Não foi possível consultar as sessões em ${nomes}.`;
}

function resumoDaLista(quantidade: number): string {
  if (quantidade === 0) return '';
  return quantidade === 1 ? '1 sessão na página.' : `${quantidade} sessões na página.`;
}
