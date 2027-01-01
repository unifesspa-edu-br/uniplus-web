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
import type { ItemDaJanelaDto } from '@uniplus/shared-data/autorizacao';
import {
  acompanharLeitura,
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { PERMISSOES_DO_PERFIL } from '../../../acesso/permissoes-das-telas';
import { RecusaDaLeituraComponent } from '../../../shared/recusa-da-leitura';
import { nomesDeEscopo } from '../nomes-de-escopo';
import { EscritaDoPerfil } from '../versoes/escrita-do-perfil';
import { devolverFocoAoTitulo } from '../versoes/foco-ao-titulo';
import { LeituraDosPerfis } from '../versoes/leitura-dos-perfis';
import { destinoDeVolta } from './destino-de-volta';
import { DecisaoDaRetida } from './decisao-da-retida';
import { EncerramentoDaJanela } from './encerramento-da-janela';
import { EncerramentoDaJanelaComponent } from './encerramento-da-janela.component';
import { EnvioNaJanela } from './envio-na-janela';
import { EtapaDaProtecaoDeDados } from './etapa-da-protecao-de-dados';
import { CatalogoDePermissoesStore } from '../versoes/catalogo-de-permissoes.store';
import { janelaAceitaDecisao } from './itens-da-janela';
import { JanelaDaMigracaoStore } from './janela-da-migracao.store';
import { LoteDaMigracao } from './lote-da-migracao';
import { LoteDaMigracaoComponent } from './lote-da-migracao.component';
import { PrazoDaJanelaComponent } from './prazo-da-janela.component';
import { ProtecaoDeDadosDaJanelaComponent } from './protecao-de-dados-da-janela.component';
import { RetidasDaJanelaComponent } from './retidas-da-janela.component';
import { TabelaDaJanelaComponent } from './tabela-da-janela.component';

const ID_DO_TITULO = 'cfg-janela-titulo';
const { autorizacao } = PERMISSAO;

/** A janela de migração de um perfil: o lote, as retidas, a etapa de proteção de dados, o encerramento e o prazo. */
@Component({
  selector: 'cfg-janela-da-migracao-page',
  standalone: true,
  imports: [
    RouterLink,
    AlertComponent,
    EncerramentoDaJanelaComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    LoteDaMigracaoComponent,
    PrazoDaJanelaComponent,
    ProtecaoDeDadosDaJanelaComponent,
    RecusaDaLeituraComponent,
    RetidasDaJanelaComponent,
    SpinnerComponent,
    TabelaDaJanelaComponent,
  ],
  providers: [
    JanelaDaMigracaoStore,
    { provide: LeituraDosPerfis, useExisting: JanelaDaMigracaoStore },
    CatalogoDePermissoesStore,
    EscritaDoPerfil,
    EnvioNaJanela,
    LoteDaMigracao,
    DecisaoDaRetida,
    EtapaDaProtecaoDeDados,
    EncerramentoDaJanela,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cfg-page' },
  templateUrl: './janela-da-migracao.page.html',
})
export class JanelaDaMigracaoPage {
  /** Vem do parâmetro `:id` da rota: o perfil. */
  readonly id = input.required<string>();

  protected readonly store = inject(JanelaDaMigracaoStore);
  protected readonly envio = inject(EnvioNaJanela);
  private readonly retida = inject(DecisaoDaRetida);
  private readonly lote = inject(LoteDaMigracao);
  private readonly protecao = inject(EtapaDaProtecaoDeDados);
  private readonly encerramento = inject(EncerramentoDaJanela);
  private readonly escrita = inject(EscritaDoPerfil);
  private readonly permissoes = inject(PermissoesService);
  protected readonly idDoTitulo = ID_DO_TITULO;
  protected readonly janelaAceitaDecisao = janelaAceitaDecisao;
  protected readonly escopos = nomesDeEscopo();
  protected readonly nomeDoEscopo = (item: ItemDaJanelaDto): string =>
    this.escopos.nomeDoItem(item);
  protected readonly podeComoGestao = computed(() =>
    this.permissoes.tem(autorizacao.perfisAprovarFuncional),
  );
  protected readonly podeComoProtecaoDeDados = computed(() =>
    this.permissoes.tem(autorizacao.perfisAprovarProtecaoDeDados),
  );
  protected readonly volta = computed(() => destinoDeVolta(this.permissoes));
  protected readonly podeVerOPerfil = computed(() =>
    this.permissoes.temAlguma(...PERMISSOES_DO_PERFIL),
  );
  protected readonly leitura = acompanharLeitura({
    assunto: 'revisão das concessões do perfil',
    falha: this.store.falha,
    pendente: this.store.carregando,
    indisponivel: this.escrita.gravando,
    recusada: computed(() => this.store.recusa() !== null),
    recarregar: () => this.store.tentarNovamente(),
    destino: () => document.getElementById(ID_DO_TITULO),
    registro: computed(() => this.store.perfilId() ?? null),
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.abrirPerfil(id));
    });
    devolverFocoAoTitulo(this.escrita.gravando, ID_DO_TITULO, this.id);
  }
  /** O que foi escolhido, digitado ou enviado para um perfil não passa para outro. */
  private abrirPerfil(id: string): void {
    this.envio.abandonar();
    this.retida.abandonar();
    this.lote.abandonar();
    this.protecao.abandonar();
    this.encerramento.abandonar();
    this.store.perfilId.set(id);
  }
}
