import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { SentidoDoParecerCodigo } from '@uniplus/shared-data/selecao';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { AcessoPelaBanca } from '../../parecer-da-banca/acesso-pela-banca';
import { PaginaDoParecerComponent } from '../../parecer-da-banca/pagina-do-parecer.component';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { mudouConfiguracao } from '../../parecer-da-banca/recusas-do-ato';
import { AcoesDoParecerComponent } from './acoes-do-parecer.component';
import { alvoDaLinha, alvoDaPagina, type AlvoDoParecer } from './alvo-do-parecer';
import { ATO_DA_CLASSIFICACAO } from './ato-da-classificacao';
import { CamposDoParecerComponent, ID_DOS_CAMPOS_INVALIDOS } from './campos-do-parecer.component';
import { ContextoDoParecerComponent } from './contexto-do-parecer.component';
import {
  EstadoDoParecerDaClassificacao,
  FILTRO_DE_TODAS_AS_INSCRICOES,
} from './estado-do-parecer-da-classificacao';
import { FiltrosDoParecerComponent } from './filtros-do-parecer.component';
import {
  LeituraDoParecerDialogComponent,
  type LeituraPedida,
} from './leitura-do-parecer-dialog.component';
import type { LinhaDoParecer } from './linha-do-parecer';
import { ParecerAberto } from './parecer-aberto';
import { pedeNovaLeitura } from './recusas-da-classificacao';
import { ResumoDoParecerComponent } from './resumo-do-parecer.component';
import { TabelaDoParecerComponent } from './tabela-do-parecer.component';
import { textoDosPareceresRegistrados } from './textos-da-classificacao';

@Component({
  selector: 'sel-parecer-da-classificacao-page',
  standalone: true,
  imports: [
    PaginaDoParecerComponent,
    ParecerEmConjuntoDialogComponent,
    AcoesDoParecerComponent,
    CamposDoParecerComponent,
    ContextoDoParecerComponent,
    FiltrosDoParecerComponent,
    LeituraDoParecerDialogComponent,
    ResumoDoParecerComponent,
    TabelaDoParecerComponent,
  ],
  providers: [
    ATO_DA_CLASSIFICACAO,
    AcessoPelaBanca,
    EstadoDoParecerDaClassificacao,
    ParecerEmConjunto,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parecer-da-classificacao.page.html',
  styles: ':host { display: block; }',
})
export class ParecerDaClassificacaoPage {
  protected readonly idDoEstado = 'estado-da-lista-de-pareceres';
  protected readonly idDoImpedimento = 'calculo-sem-parecer';
  private readonly rota = inject(ActivatedRoute);
  private readonly parametros = toSignal(this.rota.paramMap, { requireSync: true });
  private readonly conjunto = inject(ParecerEmConjunto);
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly pagina = viewChild.required(PaginaDoParecerComponent);
  protected readonly estado = inject(EstadoDoParecerDaClassificacao);
  protected readonly aberto = inject(ParecerAberto);
  protected readonly local = computed(() => {
    const p = this.parametros();
    const processoId = p.get('id');
    const faseId = p.get('faseId');
    const bancaId = p.get('bancaId');
    return processoId && faseId && bancaId ? { processoId, faseId, bancaId } : null;
  });
  protected readonly registro = computed(() => {
    const local = this.local();
    return local
      ? `${local.processoId}|${local.faseId}|${local.bancaId}|${this.estado.produtoEscolhido() ?? ''}`
      : null;
  });
  protected readonly alvo = signal<AlvoDoParecer | null>(null);
  protected readonly dialogoAberto = signal(false);
  protected readonly anuncio = signal('');
  protected readonly leitura = signal<LeituraPedida | null>(null);
  private origemDaLeitura: Element | null = null;
  protected readonly impedimento = computed(() =>
    this.estado.aceitaParecer() ? null : this.idDoImpedimento,
  );
  protected readonly impedimentoDosCampos = computed(() =>
    this.aberto.camposInvalidos() ? ID_DOS_CAMPOS_INVALIDOS : null,
  );
  protected readonly filtrada = computed(() =>
    Object.values(this.estado.filtro()).some((valor) => valor !== null),
  );

  constructor() {
    effect(() => {
      const local = this.local();
      // Outra conta na mesma aba não pode ver a lista nem o que a anterior digitou.
      this.capacidades.pessoaDaSessao();
      untracked(() => {
        this.limparDialogo();
        if (local) this.estado.iniciar(local);
      });
    });
  }

  private limparDialogo(): void {
    this.conjunto.descartar();
    this.aberto.descartar();
    this.dialogoAberto.set(false);
    this.alvo.set(null);
    this.anuncio.set('');
    this.leitura.set(null);
  }

  /** O que se lê fica fixado no clique: a lista pode mudar com o diálogo aberto. */
  protected abrirLeitura({ id: inscricaoId, identificacao }: LinhaDoParecer): void {
    const local = this.local();
    const calculoId = this.estado.calculoId();
    if (!local || !calculoId) return;
    this.origemDaLeitura = document.activeElement;
    this.leitura.set({ local, calculoId, inscricaoId, identificacao });
  }

  /** O diálogo devolve o foco ao botão; a lista relida pode tê-lo tirado da tela. */
  protected fecharLeitura(): void {
    this.leitura.set(null);
    if (this.origemDaLeitura?.isConnected === false) this.pagina().focarOTitulo();
    this.origemDaLeitura = null;
  }

  protected abrirDaLinha(linha: LinhaDoParecer): void {
    this.abrir(alvoDaLinha(linha));
  }

  protected abrirDaPagina(sentido: SentidoDoParecerCodigo): void {
    this.abrir(alvoDaPagina(this.estado.linhas(), sentido));
  }

  protected abrirDoFiltro(): void {
    const alvo = this.estado.alvoDoFiltro();
    if (alvo) this.abrir(alvo);
  }

  /** Com um envio sem confirmação, o diálogo reabre com o que foi enviado, para repetir. */
  private abrir(alvo: AlvoDoParecer): void {
    const resultado = this.estado.resultado();
    if (!resultado?.calculo) return;
    if (!this.conjunto.incerta()) {
      this.alvo.set(alvo);
      this.aberto.abrir({ alvo, calculoId: resultado.calculo.id, motivos: resultado.motivos });
    }
    this.dialogoAberto.set(true);
  }

  /** Fechado o diálogo, o digitado só fica para repetir um envio sem confirmação. */
  protected mudarODialogo(aberto: boolean): void {
    this.dialogoAberto.set(aberto);
    if (!aberto && !this.conjunto.incerta()) this.aberto.apagarDigitado();
  }

  protected concluido(quantidade: number): void {
    this.pagina().concluir(textoDosPareceresRegistrados(quantidade));
  }

  protected atualizarConfiguracao(): void {
    this.pagina().atualizarAposMudanca();
  }

  protected tratarRecusa(problema: ProblemDetails): void {
    if (pedeNovaLeitura(problema)) this.estado.relerSemAcoes();
    else if (ehRecusaDeAcesso(problema)) this.estado.revalidarAcesso();
    else if (mudouConfiguracao({ problema, incerta: false })) {
      this.estado.configuracaoMudou.set(true);
    }
  }

  protected mostrarTodas(): void {
    this.estado.aplicarFiltro(FILTRO_DE_TODAS_AS_INSCRICOES);
  }
}
