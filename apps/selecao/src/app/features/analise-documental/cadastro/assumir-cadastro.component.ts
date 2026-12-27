import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoCadastroCodigo,
  resumoDosCadastrosDaBancaRequest,
  type CadastroAbertoDto,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';
import {
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { AssuncaoDeCadastro, type CadastroEmAssuncao } from '../assuncao-de-cadastro';
import { citacoesDoCadastro } from '../linha-do-cadastro';
import { impedimentoParaAssumir } from '../regras-para-assumir';
import { TRABALHO_DA_BANCA, podeConduzir } from '../trabalho-da-banca';
import { LeituraDoCadastro, type CadastroAAbrir } from './leitura-do-cadastro';
import { providenciaDaRecusa, retiradaPelaRecusaDoAto } from './providencia-da-recusa';

const NAO_ASSUMIDO = 'O cadastro não foi assumido';
const AGUARDE_A_LEITURA = 'Aguarde o cadastro ser lido de novo.';

/**
 * «Assumir» na página do cadastro, para quem o abriu sem estar com ele. Quem diz se a banca deixa
 * assumir é o resumo dela, lido só com o cadastro disponível. Fica montado enquanto a rota mostra o
 * cadastro: a recusa continua na tela depois que ele deixa de estar disponível ou é lido de novo.
 * A banca que decide por votação não recebe os motivos do parecer, e nela nada se assume.
 */
@Component({
  selector: 'sel-assumir-cadastro',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col', '[style.display]': "visivel() ? null : 'none'" },
  template: `
    <div #resultado tabindex="-1">
      <ui-recusa-no-dialogo [recusa]="assuncao.recusa()" [textoIncerto]="assuncao.textoIncerto()" />
      @if (assuncao.envio.semConfirmacao(); as pedidoSemResposta) {
        <button
          type="button"
          class="btn btn--secondary"
          [uiIndisponivelPeloMotivo]="espera() ? idDoMotivo : null"
          (click)="assumir(pedidoSemResposta)"
        >
          Repetir envio
        </button>
      }
    </div>
    @if (disponivel()) {
      <ui-falha-de-leitura
        titulo="Não foi possível saber se você pode assumir este cadastro"
        [leitura]="leituraDasRegras"
      />
      @if (impedimento(); as motivo) {
        <p>{{ motivo }}</p>
      } @else if (regras.data() && !assuncao.envio.semConfirmacao()) {
        <div>
          <button
            type="button"
            class="btn btn--primary"
            [attr.aria-label]="nomeDoBotao()"
            [uiIndisponivelPeloMotivo]="espera() ? idDoMotivo : null"
            (click)="assumir(pedido())"
          >
            Assumir
          </button>
        </div>
      } @else if (regras.isLoading()) {
        <p role="status">
          <ui-spinner spinnerSize="sm" [decorativo]="true" /> Conferindo se você pode assumir este
          cadastro
        </p>
      }
    }
    @if (espera(); as motivo) {
      <p [id]="idDoMotivo">{{ motivo }}</p>
    }
  `,
})
export class AssumirCadastroComponent {
  readonly aberto = input.required<CadastroAAbrir>();
  /** Nulo enquanto a leitura do cadastro não responde ou falha. */
  readonly cadastro = input.required<CadastroAbertoDto | null>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly areaDoResultado = viewChild.required<ElementRef<HTMLElement>>('resultado');

  protected readonly idDoMotivo = 'espera-para-assumir';
  private readonly avaliacaoId = computed(() => this.aberto().avaliacaoId);
  protected readonly disponivel = computed(() => {
    const cadastro = this.cadastro();
    const daAnalise = !!cadastro?.impedimentosDoParecer;
    return (
      daAnalise &&
      cadastro.situacao === SituacaoDoCadastroCodigo.DISPONIVEL &&
      !(cadastro.reservado === true && cadastro.reservadoAMim !== true)
    );
  });
  protected readonly regras = useApiResource<ResumoDosCadastrosDaBancaDto>(() =>
    this.disponivel()
      ? resumoDosCadastrosDaBancaRequest(this.basePath, this.aberto().local)
      : undefined,
  );
  protected readonly leituraDasRegras = acompanharLeitura({
    assunto: 'regras para assumir',
    falha: computed(() => textoDaFalhaDaLeitura(this.regras, this.problemI18n)),
    pendente: this.regras.isLoading,
    recarregar: () => this.regras.reload(),
    destino: () => this.host.nativeElement.querySelector('button'),
  });
  /** Fica o último valor lido: a recusa continua na tela quando o resumo deixa de ser lido. */
  private readonly conduz = linkedSignal<ResumoDosCadastrosDaBancaDto | null, boolean>({
    source: this.regras.data,
    computation: (resumo, anterior) =>
      resumo ? podeConduzir(this.trabalho, resumo) : (anterior?.value ?? false),
  });
  protected readonly assuncao = new AssuncaoDeCadastro({
    descricao: (avaliacaoId) => this.descricaoDe(avaliacaoId),
    conduz: () => this.conduz(),
  });
  protected readonly impedimento = computed(() => this.impedimentoDasRegras());
  protected readonly pedido = computed<CadastroEmAssuncao>(() => ({
    local: this.aberto().local,
    avaliacaoId: this.avaliacaoId(),
  }));
  protected readonly nomeDoBotao = computed(() => {
    const cadastro = this.cadastro();
    return cadastro ? citacoesDoCadastro(cadastro).nomeDoBotao : null;
  });
  protected readonly visivel = computed(() => {
    const { recusa, semConfirmacao } = this.assuncao.envio;
    return this.disponivel() || recusa() !== null || semConfirmacao() !== null;
  });
  protected readonly espera = computed(() => {
    if (this.assuncao.envio.enviando()) return this.assuncao.impedimentoGeral();
    return this.leitura.carregando() ? AGUARDE_A_LEITURA : null;
  });

  constructor() {
    // O que foi enviado sobre outro cadastro, ou sobre o que saiu da tela, deixa de valer.
    effect(() => {
      this.avaliacaoId();
      this.leitura.retirada();
      untracked(() => this.assuncao.envio.descartar());
    });
    this.destroyRef.onDestroy(() => this.assuncao.envio.descartar());
  }

  protected async assumir(pedido: CadastroEmAssuncao): Promise<void> {
    // O botão indisponível continua focável e clicável; quem recusa o envio é este método.
    if (this.espera()) return;
    const acionado = document.activeElement;
    const desfecho = await this.assuncao.envio.enviar(pedido);
    if (desfecho === null || this.destroyRef.destroyed) return;
    if (desfecho === 'aceito') {
      this.leitura.concluirAcao(this.assuncao.confirmacao(pedido.avaliacaoId), 'parecer');
      return;
    }
    if (desfecho === 'recusado') this.reagirARecusa();
    this.focarOResultado(acionado);
  }

  private reagirARecusa(): void {
    const problema = this.assuncao.envio.recusa()?.problema;
    const providencia = problema ? providenciaDaRecusa(problema) : 'nenhuma';
    if (problema && providencia === 'retirar') {
      const tabela = this.assuncao.tabelaDeRecusas();
      this.leitura.retirar(retiradaPelaRecusaDoAto(problema, NAO_ASSUMIDO, tabela));
    } else if (providencia === 'conferir') {
      void this.leitura.conferirAcesso(NAO_ASSUMIDO);
    } else {
      this.leitura.reler();
      this.regras.reler();
    }
  }

  /** Quem já foi para outro controle enquanto o pedido corria continua onde está. */
  private focarOResultado(acionado: Element | null): void {
    const atual = document.activeElement;
    if (atual !== acionado && atual !== document.body) return;
    afterNextRender(() => this.areaDoResultado().nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private descricaoDe(avaliacaoId: string): string | null {
    const cadastro = this.cadastro();
    return cadastro?.avaliacaoId === avaliacaoId ? citacoesDoCadastro(cadastro).descricao : null;
  }

  private impedimentoDasRegras(): string | null {
    const resumo = this.regras.data();
    const cadastro = this.cadastro();
    if (!resumo || !cadastro) return null;
    const leitura = { resumo, agora: new Date(), trabalho: this.trabalho };
    return impedimentoParaAssumir(cadastro.chamada.id, leitura);
  }
}
