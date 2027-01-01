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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../acompanhamento/processo/aba-do-processo';
import { focoPerdido } from '../acompanhamento/bancas/foco-perdido';
import { AgendarDialogComponent } from './agendar-dialog.component';
import { AlterarDialogComponent } from './alterar-dialog.component';
import { BotaoDeFaltasComponent } from './botao-de-faltas.component';
import { ChamadasDaAgendaComponent } from './chamadas-da-agenda.component';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { FiltroDeChamadaComponent } from './filtro-de-chamada.component';
import { IncluirDialogComponent } from './incluir-dialog.component';
import { InformarLinksDialogComponent } from './informar-links-dialog.component';
import { salaEstaSendoCriada } from './local-da-sessao.component';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { PessoasSemSessaoComponent } from './pessoas-sem-sessao.component';
import { RegistrarPresencaDialogComponent } from './registrar-presenca-dialog.component';
import { RegistrarFaltasDialogComponent } from './registrar-faltas-dialog.component';
import { TabelaDasSessoesComponent } from './tabela-das-sessoes.component';

const SEM_SESSAO = {
  titulo: 'Nenhuma sessão agendada',
  descricao: 'Quando houver sessões agendadas nesta banca, elas aparecem aqui.',
  podeLimpar: false,
};

const SEM_SESSAO_NA_CHAMADA = {
  titulo: 'Nenhuma sessão nesta chamada',
  descricao: 'Limpe o filtro para ver as sessões das demais chamadas.',
  podeLimpar: true,
};

@Component({
  selector: 'sel-sessoes-da-banca-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    SpinnerComponent,
    AgendarDialogComponent,
    AlterarDialogComponent,
    BotaoDeFaltasComponent,
    ChamadasDaAgendaComponent,
    FiltroDeChamadaComponent,
    IncluirDialogComponent,
    InformarLinksDialogComponent,
    PessoasSemSessaoComponent,
    RegistrarPresencaDialogComponent,
    RegistrarFaltasDialogComponent,
    TabelaDasSessoesComponent,
  ],
  providers: [EstadoDaAgenda, MarcacaoDePessoas, EnviosDaAgenda, ComandosDaAgenda],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sessoes-da-banca.page.html',
})
export class SessoesDaBancaPage {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  protected readonly estado = inject(EstadoDaAgenda);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly haSalasSendoCriadas = computed(() =>
    this.estado.lista
      .itens()
      .some(
        (sessao) =>
          salaEstaSendoCriada(sessao.salaDaEntrevista) ||
          salaEstaSendoCriada(sessao.salaDaDiscussao),
      ),
  );
  protected readonly haLinksParaInformar = computed(
    () =>
      this.comandos.aberto()?.tipo === 'informar-links' ||
      (!this.estado.banca()?.encerrada &&
        this.estado
          .linhas()
          .some(
            ({ sessao }) =>
              !!sessao.acoes?.informarLinkDaEntrevista?.permitida ||
              !!sessao.acoes?.informarLinkDaDiscussao?.permitida,
          )),
  );
  protected readonly haRegistro = computed(
    () =>
      this.comandos.aberto()?.tipo === 'registrar' ||
      this.comandos.aberto()?.tipo === 'registrar-faltas' ||
      this.estado.linhas().some(({ sessao }) => !!sessao.registrarPresenca),
  );
  protected readonly haMarcacaoPorFalta = computed(() =>
    this.estado
      .linhas()
      .some(
        ({ sessao }) =>
          sessao.registrarPresenca != null && sessao.registrarFalta?.permitida === true,
      ),
  );
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly rotaDoAcompanhamento = rotaDoAcompanhamento;
  protected readonly titulo = computed(() => this.tituloDaPagina());
  protected readonly vazio = computed(() =>
    this.estado.chamadaId() === null ? SEM_SESSAO : SEM_SESSAO_NA_CHAMADA,
  );
  protected readonly situacaoDaLista = computed(() => this.textoDaSituacao());
  private readonly registroDoLocal = computed(() => {
    const local = this.estado.local();
    return `${local.processoId}|${local.faseId}|${local.etapaId}|${local.bancaId}`;
  });
  protected readonly leituraDaLista = acompanharLeitura({
    assunto: 'sessões',
    falha: computed(() => {
      const situacao = this.estado.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.estado.lista.carregando,
    recarregar: () => this.estado.lista.tentarNovamente(),
    registro: this.registroDoLocal,
    destino: () => this.cabecalho(),
  });
  protected readonly leituraDoResumo = acompanharLeitura({
    assunto: 'chamadas da banca',
    falha: this.estado.falhaDoResumo,
    pendente: this.estado.carregandoResumo,
    recarregar: () => this.estado.recarregarResumo(),
    registro: this.registroDoLocal,
    destino: () => this.cabecalho(),
  });

  constructor() {
    effect(() => {
      if (this.comandos.focoAposReleitura() > 0)
        untracked(() => this.focarDepoisDeMostrar(() => this.cabecalho()));
    });
    effect(() => {
      if (this.comandos.avisoDeMudanca()) untracked(() => this.focarOAvisoDeMudanca());
    });
    effect(() => {
      const acesso = this.estado.acesso();
      if (acesso !== 'verificando' && acesso !== 'permitido') {
        untracked(() => this.recuperarFoco());
      }
    });
  }

  /** A chamada fica no endereço, para o filtro valer ao recarregar e ao voltar. */
  protected filtrar(chamadaId: string | null): Promise<boolean> {
    return this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: { chamada: chamadaId },
      queryParamsHandling: 'merge',
    });
  }

  /** O botão some com o aviso de lista vazia: o foco vai para o filtro. */
  protected async limparFiltro(): Promise<void> {
    await this.filtrar(null);
    this.focarDepoisDeMostrar(
      () => this.host.nativeElement.querySelector('select') ?? this.cabecalho(),
    );
  }

  protected atualizarSessoes(): void {
    this.estado.lista.reler();
    this.focarDepoisDeMostrar(() => this.cabecalho());
  }

  /** Com um diálogo aberto, o foco é dele: o aviso espera na página. */
  private focarOAvisoDeMudanca(): void {
    if (this.comandos.aberto() !== null) return;
    this.focarDepoisDeMostrar(() => this.host.nativeElement.querySelector('[data-mudou]'));
  }

  private tituloDaPagina(): string {
    const banca = this.estado.acesso() === 'permitido' ? this.estado.banca() : null;
    return banca ? `Sessões — ${banca.nome}` : 'Sessões da banca';
  }

  private focarDepoisDeMostrar(destino: () => HTMLElement | null): void {
    afterNextRender(() => destino()?.focus(), { injector: this.injector });
  }

  /** A recusa troca o conteúdo: se o controle focado saiu com ele, o foco vai para o título. */
  private recuperarFoco(): void {
    this.focarDepoisDeMostrar(() => (focoPerdido() ? this.cabecalho() : null));
  }

  private cabecalho(): HTMLElement | null {
    return this.host.nativeElement.querySelector('h1');
  }

  private textoDaSituacao(): string {
    if (this.estado.lista.carregando()) return 'Carregando as sessões';
    const quantidade = this.estado.linhas().length;
    // A lista vazia tem aviso próprio, que já se anuncia.
    if (quantidade === 0) return '';
    return `${quantidade} ${quantidade === 1 ? 'sessão' : 'sessões'} na página`;
  }
}
