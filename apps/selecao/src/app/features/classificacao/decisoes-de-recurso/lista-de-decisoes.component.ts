import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { tap } from 'rxjs';
import {
  EnvioDoComando,
  motivoDaRecusa,
  type ListaPorCursor,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import {
  DecisoesDeRecursoPorAplicarApi,
  type DecisaoDeRecursoPorAplicar,
  type ItemDaClassificacao,
  type ReenvioDaDecisaoSobreNota,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  RecusaNoDialogoComponent,
  SOMENTE_AS_MENSAGENS_DA_API,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { falhaDaConsulta, recusasDaConsulta, vistaDaLista } from '../recusa-e-falha-da-consulta';

@Component({
  selector: 'sel-lista-de-decisoes',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
    RecusaNoDialogoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-decisoes.component.html',
})
export class ListaDeDecisoesComponent {
  readonly lista = input.required<ListaPorCursor<DecisaoDeRecursoPorAplicar>>();
  readonly item = input.required<ItemDaClassificacao>();
  readonly escopo = input.required<string | null>();
  readonly podeReenviar = input.required<boolean>();
  readonly respostaRecebida = output<void>();
  private readonly api = inject(DecisoesDeRecursoPorAplicarApi);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = linkedSignal({
    source: this.escopo,
    computation: () => new Map<string, EnvioDoComando>(),
  });
  protected readonly envioEmAndamento = linkedSignal<string | null, string | null>({
    source: this.escopo,
    computation: () => null,
  });
  protected readonly identificacaoDaDecisao = linkedSignal({
    source: this.escopo,
    computation: () => '',
  });
  protected readonly recusa = linkedSignal<string | null, RecusaDoComando | null>({
    source: this.escopo,
    computation: () => null,
  });
  protected readonly aviso = linkedSignal({ source: this.escopo, computation: () => '' });
  protected readonly recusaDoReenvio = computed(() =>
    recusaVista(this.recusa(), {}, SOMENTE_AS_MENSAGENS_DA_API),
  );
  protected readonly vistaDasDecisoes = computed(() =>
    vistaDaLista(this.lista().situacao(), this.lista().problem()),
  );
  protected readonly recusasDaLeitura = computed(() => recusasDaConsulta(this.lista().problem()));
  protected readonly motivoSemAcesso = computed(() => {
    const problema = this.lista().problem();
    return problema ? motivoDaRecusa(problema) : '';
  });
  private readonly focoAposLeitura = linkedSignal<string | null, string | null>({
    source: this.escopo,
    computation: () => null,
  });

  constructor() {
    effect(() => this.restaurarFoco());
  }

  private restaurarFoco(): void {
    const id = this.focoAposLeitura();
    if (id === null || this.lista().carregando()) return;
    afterNextRender(() => this.focarDecisaoOuTitulo(id), { injector: this.injector });
    this.focoAposLeitura.set(null);
  }

  private focarDecisaoOuTitulo(id: string): void {
    if (document.activeElement !== document.body) return;
    const botao = document.getElementById(`reenviar-${id}`);
    (botao ?? document.getElementById('decisoes-por-aplicar'))?.focus();
  }

  protected envio(id: string): EnvioDoComando {
    const envios = this.envios();
    const existente = envios.get(id);
    if (existente) return existente;
    const novo = new EnvioDoComando();
    envios.set(id, novo);
    return novo;
  }

  protected async reenviar(id: string): Promise<void> {
    const envio = this.envio(id);
    if (!this.podeReenviar() || this.envioEmAndamento() || this.lista().carregando()) return;
    const envios = this.envios();
    this.envioEmAndamento.set(id);
    const linha = this.linhas().find((linha) => linha.decisaoId === id);
    this.identificacaoDaDecisao.set(`${linha?.data ?? ''}, código ${linha?.codigo ?? ''}`);
    this.recusa.set(null);
    this.aviso.set(`Reenviando decisão de ${this.identificacaoDaDecisao()}…`);
    const recebido = await this.enviarDecisao(envio, id);
    if (this.destroyRef.destroyed || envios !== this.envios()) return;
    this.envioEmAndamento.set(null);
    this.concluirReenvio(envio, recebido);
  }

  private async enviarDecisao(
    envio: EnvioDoComando,
    id: string,
  ): Promise<ReenvioDaDecisaoSobreNota | undefined> {
    let recebido: ReenvioDaDecisaoSobreNota | undefined;
    await envio.enviar(null, (contexto) =>
      this.api
        .reenviar(this.item(), id, contexto)
        .pipe(tap((resposta) => (recebido = resposta.ok ? resposta.data : undefined))),
    );
    return recebido;
  }

  /** O resultado e a causa como a API os escreveu, precedidos da decisão reenviada. */
  private textoDoResultado(recebido?: ReenvioDaDecisaoSobreNota): string {
    if (!recebido) return '';
    const { resultado, causa } = recebido;
    const decisao = `Decisão de ${this.identificacaoDaDecisao()}.`;
    return [decisao, `${resultado.rotulo}.`, causa?.rotulo].filter(Boolean).join(' ');
  }

  private concluirReenvio(envio: EnvioDoComando, recebido?: ReenvioDaDecisaoSobreNota): void {
    this.recusa.set(envio.recusa());
    this.aviso.set(this.textoDoResultado(recebido));
    if (envio.recusa()) levarOFocoARecusa(this.injector, 'recusa-do-reenvio');
    const linhaFocada = document.activeElement?.closest('tr')?.getAttribute('data-decisao');
    this.lista().recomecar();
    if (linhaFocada) this.focoAposLeitura.set(linhaFocada);
    this.respostaRecebida.emit();
  }
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => falhaDaConsulta(this.lista().situacao(), this.lista().problem())),
    pendente: computed(() => this.lista().carregando()),
    recarregar: () => this.lista().tentarNovamente(),
    destino: () => document.getElementById('decisoes-por-aplicar'),
    recusada: computed(() => this.vistaDasDecisoes() !== 'lista'),
  });
  protected readonly linhas = computed(() =>
    this.lista()
      .itens()
      .map((decisao) => ({
        ...decisao,
        data: instanteLegivel(decisao.decididaEm),
        codigo: decisao.decisaoId.slice(-8),
      })),
  );
}
