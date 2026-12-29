import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, pairwise } from 'rxjs';

import {
  PERMISSAO,
  PermissoesService,
  type CodigoDePermissao,
} from '@uniplus/shared-auth/bootstrap';
import {
  PublicacaoDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { lerEtapaDoEnemPublicada } from '../../processo-seletivo/notas-do-enem/leitura-da-etapa-do-enem';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import {
  SEM_CAPACIDADES,
  podeEntrarNasNotasDoEnem,
  recursoPorVotacao,
} from '../../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import {
  PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO,
  PERMISSOES_DO_RESULTADO_PRELIMINAR,
  PERMISSOES_DO_ATALHO_DE_EDITAR,
} from '../../../acesso/permissoes-das-telas';
import { TrilhaContextual } from '../../../trilha-contextual';
import { BancasDoProcessoComponent } from '../bancas/bancas-do-processo.component';
import { EnviosDasBancas } from '../bancas/envios-das-bancas';
import { InscricoesDoProcessoComponent } from '../../inscricoes/inscricoes-do-processo.component';
import { IndicadoresDoProcessoComponent } from './indicadores-do-processo.component';
import { DistribuicoesDoProcessoComponent } from './distribuicoes-do-processo.component';
import { abaDoParametro, parametrosDaAba, type CodigoDaAba } from './aba-do-processo';
import { AcompanhamentoDoProcessoComponent } from './acompanhamento-do-processo.component';
import {
  atalhosDasBancasDaPessoa,
  atalhosDoAcompanhamento,
  type PermissoesDosAtalhos,
} from './atalhos-do-acompanhamento';
import {
  ConsultaDoAcompanhamento,
  type SituacaoDoAcompanhamento,
} from './consulta-do-acompanhamento';
import { convocadosDoAcompanhamento } from './convocados-do-acompanhamento';

const ROTA_DO_PAINEL = '/dashboard';

function estadoDaEtapa(resultado: Awaited<ReturnType<typeof lerEtapaDoEnemPublicada>>) {
  if (
    resultado === 'configuracaoInvalida' ||
    (typeof resultado === 'object' && resultado !== null && 'ok' in resultado)
  )
    return 'falha';
  return resultado === null || resultado === 'rascunho' ? 'semEtapa' : 'enem';
}

/**
 * Página contextual do acompanhamento: lê a rota, consulta o processo, decide os atalhos pelas
 * permissões, dá ao shell a trilha com o nome do processo e entrega o resto à apresentação, que não
 * conhece nenhum desses assuntos. A aba aberta fica na query string (`?aba=`), e a lista das
 * inscrições e as bancas só são criadas quando a aba respectiva é aberta.
 */
@Component({
  selector: 'sel-acompanhamento-do-processo-page',
  standalone: true,
  imports: [
    AcompanhamentoDoProcessoComponent,
    BancasDoProcessoComponent,
    InscricoesDoProcessoComponent,
    IndicadoresDoProcessoComponent,
    DistribuicoesDoProcessoComponent,
    RouterLink,
  ],
  providers: [ConsultaDoAcompanhamento, EnviosDasBancas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A apresentação interna é quem organiza o leiaute; esta página não cria uma caixa a mais.
  styles: `
    :host {
      display: contents;
    }
  `,
  template: `
    <sel-acompanhamento-do-processo
      [situacao]="consulta.situacao()"
      [destinoDoPainel]="rotaDoPainel"
      [aba]="aba()"
      (abaChange)="trocarAba($event)"
      (tentarNovamente)="consulta.tentarNovamente()"
    >
      @for (atalho of atalhos(); track atalho.rotulo) {
        <a acoesDoProcesso class="btn btn--secondary" [routerLink]="atalho.destino">
          {{ atalho.rotulo }}
        </a>
      }
      @if (acessoSemConfirmacao()) {
        <button acoesDoProcesso type="button" class="btn btn--tertiary" (click)="lerAcessoDeNovo()">
          Não foi possível confirmar o acesso pelas bancas. Tentar de novo
        </button>
      }
      @if (processoDoAcompanhamento(); as processo) {
        <sel-indicadores-do-processo conteudoDoAcompanhamento [processo]="processo" />
      }
      @if (processoDoAcompanhamento(); as processo) {
        <sel-distribuicoes-do-processo conteudoDoAcompanhamento [processo]="processo" />
      }
      @if (processoDasInscricoes(); as processoId) {
        <sel-inscricoes-do-processo conteudoDasInscricoes [processoId]="processoId" />
      }
      @if (processoDasBancas(); as processo) {
        <sel-bancas-do-processo
          conteudoDasBancas
          [processo]="processo"
          [bancasComSessoes]="capacidadesLidas().bancasComSessoes"
          [bancasDeRecurso]="bancasDeRecursoPermitidas()"
        />
      }
      <div
        conteudoDasNotas
        [attr.aria-busy]="
          estadoDasNotas() === 'lendo' ||
          (estadoDasNotas() === 'enem' && acessoAsNotas() === 'pendente')
        "
      >
        <div role="status" aria-live="polite">
          @switch (estadoDasNotas()) {
            @case ('lendo') {
              <p>Carregando informações das notas...</p>
            }
            @case ('falha') {
              <p>Não foi possível carregar as informações das notas.</p>
            }
            @case ('enem') {
              @if (acessoAsNotas() === 'confirmado') {
                <p>Acesso às notas confirmado.</p>
              } @else if (acessoAsNotas() === 'semAcesso') {
                <p>As notas vêm do INEP e são tratadas pela banca de importação.</p>
              } @else if (acessoAsNotas() === 'falha') {
                <p>Não foi possível confirmar o acesso às notas.</p>
              } @else {
                <p>Confirmando acesso às notas...</p>
              }
            }
            @default {
              <p>Não há informações de Notas disponíveis no momento</p>
            }
          }
        </div>
        @if (estadoDasNotas() === 'enem' && acessoAsNotas() === 'confirmado') {
          <a [routerLink]="['/processo-seletivo', processoDoAcompanhamento()?.id, 'notas-do-enem']"
            >Notas do ENEM</a
          >
        }
      </div>
    </sel-acompanhamento-do-processo>
  `,
})
export class AcompanhamentoDoProcessoPage {
  protected readonly consulta = inject(ConsultaDoAcompanhamento);
  private readonly envios = inject(EnviosDasBancas);
  private readonly publicacao = inject(PublicacaoDoProcessoApi);
  private readonly revisaoDasNotas = signal(0);
  protected readonly estadoDasNotas = signal<'lendo' | 'falha' | 'enem' | 'semEtapa'>('lendo');
  protected readonly acessoAsNotas = computed(() => {
    const leitura = this.leituraDasCapacidades();
    if (leitura?.estado === 'lida')
      return podeEntrarNasNotasDoEnem(leitura.capacidades) ? 'confirmado' : 'semAcesso';
    return leitura?.estado === 'indisponivel' || leitura?.estado === 'recusada'
      ? 'falha'
      : 'pendente';
  });
  private readonly permissoes = inject(PermissoesService);
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly trilha = inject(TrilhaContextual);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  protected readonly rotaDoPainel = ROTA_DO_PAINEL;

  protected readonly aba = toSignal(
    this.rota.queryParamMap.pipe(map((parametros) => abaDoParametro(parametros.get('aba')))),
    { initialValue: abaDoParametro(this.rota.snapshot.queryParamMap.get('aba')) },
  );

  /**
   * O processo cuja lista de inscrições está criada. Nasce quando a aba Inscrições é aberta com o
   * processo lido e continua ao passar por outra aba; uma nova situação (outro processo, nova
   * sessão, falha) a desfaz, e com ela linhas e cursores.
   */
  protected readonly processoDasInscricoes = linkedSignal<
    { readonly situacao: SituacaoDoAcompanhamento; readonly aba: CodigoDaAba },
    string | null
  >({
    source: () => ({ situacao: this.consulta.situacao(), aba: this.aba() }),
    computation: ({ situacao, aba }, anterior) => {
      if (situacao.estado !== 'lido') return null;
      if (aba === 'inscricoes') return situacao.processo.id;
      return anterior?.source.situacao === situacao ? anterior.value : null;
    },
  });

  /**
   * O processo cujas bancas estão na tela. Nasce quando a aba Bancas é aberta com o processo lido
   * e continua ao passar por outra aba, para não repetir as consultas; uma nova situação o desfaz.
   */
  protected readonly processoDasBancas = linkedSignal<
    { readonly situacao: SituacaoDoAcompanhamento; readonly aba: CodigoDaAba },
    ProcessoSeletivoDto | null
  >({
    source: () => ({ situacao: this.consulta.situacao(), aba: this.aba() }),
    computation: ({ situacao, aba }, anterior) => {
      if (situacao.estado !== 'lido') return null;
      if (aba === 'bancas') return situacao.processo;
      return anterior?.source.situacao === situacao ? anterior.value : null;
    },
  });

  protected readonly processoDoAcompanhamento = computed(() => {
    const situacao = this.consulta.situacao();
    return situacao.estado === 'lido'
      ? { id: situacao.processo.id, situacao: situacao.processo.situacao }
      : null;
  });

  /** Lido a cada vez que um processo é aberto: a designação na banca pode ter mudado. */
  private readonly leituraDasCapacidades = computed(() => {
    const situacao = this.consulta.situacao();
    return situacao.estado === 'lido' ? this.capacidades.capacidadesDe(situacao.processo.id) : null;
  });

  private readonly convocados = convocadosDoAcompanhamento(this.consulta.situacao);

  private readonly capacidadesIndisponiveis = computed(
    () => this.leituraDasCapacidades()?.estado === 'indisponivel',
  );

  /** Alguma leitura de acesso pela banca falhou: o atalho não aparece e dá para tentar de novo. */
  protected readonly acessoSemConfirmacao = computed(
    () => this.capacidadesIndisponiveis() || this.convocados.falhou(),
  );
  /** Sem leitura concluída, nada é oferecido pelas bancas. */
  protected readonly capacidadesLidas = computed(() => {
    const leitura = this.leituraDasCapacidades();
    return leitura?.estado === 'lida' ? leitura.capacidades : SEM_CAPACIDADES;
  });
  protected readonly bancasDeRecursoPermitidas = computed(() =>
    this.concedidaAlguma([PERMISSAO.selecao.recursosJulgar])
      ? (this.capacidadesLidas().bancasDeRecurso ?? [])
      : [],
  );

  protected readonly atalhos = computed(() => {
    const situacao = this.consulta.situacao();
    const permissoes = this.permissoesDosAtalhos();
    return situacao.estado === 'lido' ? atalhosDoAcompanhamento(situacao.processo, permissoes) : [];
  });

  private permissoesDosAtalhos(): PermissoesDosAtalhos {
    return {
      configurar: this.concedidaAlguma(PERMISSOES_DO_ATALHO_DE_EDITAR),
      publicacoes: this.concedidaAlguma(PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO),
      classificacao: this.concedidaAlguma([PERMISSAO.selecao.classificacaoConsultar]),
      resultadoPreliminar: this.concedidaAlguma(PERMISSOES_DO_RESULTADO_PRELIMINAR),
      convocadosDaBiopsicossocial: this.convocados.disponivel(),
      ...atalhosDasBancasDaPessoa(this.capacidadesLidas()),
      recursos: this.bancasDeRecursoPermitidas().filter(recursoPorVotacao),
    };
  }

  private concedidaAlguma(codigos: readonly CodigoDePermissao[]): boolean {
    return this.permissoes.estado() === 'carregada' && this.permissoes.temAlguma(...codigos);
  }

  /** Computed, para a trilha não ser regravada a cada novo objeto de situação com o mesmo nome. */
  private readonly nomeDoProcesso = computed(() => {
    const situacao = this.consulta.situacao();
    return situacao.estado === 'lido' ? situacao.processo.nome : null;
  });

  constructor() {
    effect(() =>
      this.trilha.definir(trilhaDoAcompanhamento(ROTA_DO_PAINEL, this.nomeDoProcesso())),
    );
    effect(() => {
      const situacao = this.consulta.situacao();
      this.capacidades.pessoaDaSessao();
      if (situacao.estado === 'lido')
        untracked(() => void this.capacidades.ler(situacao.processo.id, true));
    });
    inject(DestroyRef).onDestroy(() => this.trilha.limpar());
    this.acompanharEtapaDoEnem();
    this.acompanharEntradaNasNotas();
    this.acompanharRota();
  }

  private acompanharEtapaDoEnem(): void {
    effect((onCleanup) => {
      const revisao = this.revisaoDasNotas();
      const situacao = this.consulta.situacao();
      const pessoa = this.capacidades.pessoaDaSessao();
      const controle = new AbortController();
      onCleanup(() => controle.abort());
      this.estadoDasNotas.set('lendo');
      if (situacao.estado !== 'lido') return;
      this.lerEtapaDoEnem(situacao.processo, () =>
        this.leituraAindaValida(controle.signal, situacao, pessoa, revisao),
      );
    });
  }

  private leituraAindaValida(
    sinal: AbortSignal,
    situacao: SituacaoDoAcompanhamento,
    pessoa: ReturnType<CapacidadesNaBancaDoProcesso['pessoaDaSessao']>,
    revisao: number,
  ): boolean {
    return (
      !sinal.aborted &&
      this.revisaoDasNotas() === revisao &&
      this.consulta.situacao() === situacao &&
      this.capacidades.pessoaDaSessao() === pessoa
    );
  }

  private lerEtapaDoEnem(processo: ProcessoSeletivoDto, valida: () => boolean): void {
    void lerEtapaDoEnemPublicada(this.publicacao, processo.id, processo)
      .then((resultado) => {
        if (valida()) this.estadoDasNotas.set(estadoDaEtapa(resultado));
      })
      .catch(() => {
        if (valida()) this.estadoDasNotas.set('falha');
      });
  }

  private acompanharEntradaNasNotas(): void {
    this.rota.queryParamMap
      .pipe(
        map((p) => abaDoParametro(p.get('aba'))),
        pairwise(),
        takeUntilDestroyed(),
      )
      .subscribe(([anterior, atual]) => {
        if (anterior !== 'notas' && atual === 'notas') this.revalidarNotas();
      });
  }

  private revalidarNotas(): void {
    const situacao = this.consulta.situacao();
    if (situacao.estado !== 'lido') return;
    if (situacao.processo.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO) return;
    this.revisaoDasNotas.update((valor) => valor + 1);
  }

  private acompanharRota(): void {
    this.rota.paramMap.pipe(takeUntilDestroyed()).subscribe((parametros) => {
      this.envios.descartar();
      this.consulta.abrir(parametros.get('id') ?? '');
    });
  }

  /** Relê só o que falhou. */
  protected lerAcessoDeNovo(): void {
    if (this.convocados.falhou()) this.convocados.reler();
    if (this.capacidadesIndisponiveis()) this.lerCapacidadesDeNovo();
  }

  private lerCapacidadesDeNovo(): void {
    const situacao = this.consulta.situacao();
    if (situacao.estado === 'lido') void this.capacidades.ler(situacao.processo.id, true);
  }

  protected trocarAba(aba: CodigoDaAba): void {
    if (aba === this.aba()) return;
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: parametrosDaAba(aba),
      queryParamsHandling: 'merge',
    });
  }
}

function trilhaDoAcompanhamento(destinoDoPainel: string, nome: string | null) {
  const painel = { label: 'Painel de processos', routerLink: destinoDoPainel };
  const acompanhamento = { label: 'Acompanhamento' };
  return nome === null ? [painel, acompanhamento] : [painel, { label: nome }, acompanhamento];
}
