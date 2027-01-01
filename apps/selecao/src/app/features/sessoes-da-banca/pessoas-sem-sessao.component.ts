import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListFooterComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ComandosDaAgenda } from './comandos-da-agenda';
import { DadosDaPessoaComponent } from './dados-da-pessoa.component';
import { EstadoDaAgenda } from './estado-da-agenda';
import { TITULO_DA_IDENTIFICACAO, identificacaoDaPessoa } from './identificacao-da-pessoa';
import { numeroDaChamada } from './linha-da-sessao';
import { MarcacaoDePessoas, PARTICIPANTES_POR_PEDIDO } from './marcacao-de-pessoas';
import { motivoParaAgendar } from './motivos-de-indisponibilidade';

/** Quem ainda não tem sessão, com a marcação e o agendamento. */
@Component({
  selector: 'sel-pessoas-sem-sessao',
  standalone: true,
  imports: [
    AlertComponent,
    DadosDaPessoaComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListFooterComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoas-sem-sessao.component.html',
})
export class PessoasSemSessaoComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly comandos = inject(ComandosDaAgenda);
  protected readonly estado = inject(EstadoDaAgenda);
  protected readonly marcacao = inject(MarcacaoDePessoas);
  protected readonly lista = this.estado.semSessao;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly titulo = TITULO_DA_IDENTIFICACAO;
  protected readonly identificacao = identificacaoDaPessoa;
  protected readonly limite = PARTICIPANTES_POR_PEDIDO;
  protected readonly linhas = computed(() =>
    this.lista.itens().map((pessoa) => ({
      pessoa,
      chamada: numeroDaChamada(pessoa.chamadaId, this.estado.resumo()?.chamadas ?? []),
    })),
  );
  protected readonly motivo = computed(() =>
    motivoParaAgendar(this.marcacao.pessoas(), this.estado.resumo()?.chamadas),
  );
  protected readonly contagem = computed(() => this.textoDaContagem());
  protected readonly leitura = acompanharLeitura({
    assunto: 'pessoas sem sessão',
    falha: computed(() => {
      const situacao = this.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: computed(() => {
      const local = this.estado.local();
      return `${local.processoId}|${local.faseId}|${local.etapaId}|${local.bancaId}`;
    }),
    destino: () => this.cabecalho(),
  });

  constructor() {
    effect(() => {
      const posicao = this.comandos.focoPendente();
      if (posicao === null || this.lista.carregando()) return;
      untracked(() => this.focarPosicao(posicao));
    });
  }

  protected foraDoLimite(convocacaoId: string): boolean {
    return this.marcacao.cheia() && !this.marcacao.marcada(convocacaoId);
  }

  protected conferirLimite(evento: Event, convocacaoId: string): void {
    if (this.foraDoLimite(convocacaoId)) evento.preventDefault();
  }

  protected agendar(): void {
    if (this.motivo() === null) this.comandos.abrir({ tipo: 'agendar' });
  }

  protected voltarAoInicio(): void {
    this.lista.recomecar();
    this.cabecalho()?.focus();
  }

  private textoDaContagem(): string {
    const quantidade = this.marcacao.pessoas().length;
    if (quantidade === 0) return 'Nenhuma pessoa marcada';
    return quantidade === 1 ? '1 pessoa marcada' : `${quantidade} pessoas marcadas`;
  }

  /** Depois de gravar, o foco vai à pessoa que passou a ocupar o lugar da primeira agendada. */
  private focarPosicao(posicao: number): void {
    this.comandos.focoPendente.set(null);
    afterNextRender(
      () => {
        const caixas = this.host.nativeElement.querySelectorAll<HTMLInputElement>('input');
        (caixas[Math.min(posicao, caixas.length - 1)] ?? this.cabecalho())?.focus();
      },
      { injector: this.injector },
    );
  }

  private cabecalho(): HTMLElement | null {
    return this.host.nativeElement.querySelector('h2');
  }
}
