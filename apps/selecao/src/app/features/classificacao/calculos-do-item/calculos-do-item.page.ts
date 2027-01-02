import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  PERMISSAO,
  PermissoesService,
  UserContextService,
  idDaContaAutenticada,
} from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor, useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  calculosDaClassificacaoRequest,
  decisoesDeRecursoPorAplicarRequest,
  detalheDoCalculoRequest,
  produtosPrevistosRequest,
  type CalculoDaClassificacaoDoItem,
  type DecisaoDeRecursoPorAplicar,
  type DetalheDoCalculoDaClassificacao,
  type ItemDaClassificacao,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  EstadoDaLeituraComponent,
  PageHeaderComponent,
  IndisponivelPeloMotivoDirective,
  acompanharLeituraDaTela,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { itensDaConsulta } from '../../processo-seletivo/publicacoes/previstos-do-edital';
import { nomeDoItemDoResultado, publicacaoDoItem } from '../item-do-resultado';
import {
  acompanharTrilha,
  nomeDosPrevistos,
  nivelDaClassificacao,
} from '../trilha-da-classificacao';
import { comRecusaNaTela } from '../recusa-e-falha-da-consulta';
import { TotaisDoCalculoComponent } from '../totais-do-calculo/totais-do-calculo.component';
import { ListaDeDecisoesComponent } from '../decisoes-de-recurso/lista-de-decisoes.component';
import { ListaDeCalculosComponent } from './lista-de-calculos.component';
import { PedidoDoCalculoService } from './pedido-do-calculo.service';
import { RecusaDoCalculoComponent } from './recusa-do-calculo.component';
import { SituacaoDoCalculoComponent } from './situacao-do-calculo.component';
import { calculoEmTela } from './calculo-em-tela';

/** Os cálculos da classificação de um item: a situação, o pedido, a lista e os totais. */
@Component({
  selector: 'sel-calculos-do-item',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    EstadoDaLeituraComponent,
    ListaDeCalculosComponent,
    ListaDeDecisoesComponent,
    PageHeaderComponent,
    RecusaDoCalculoComponent,
    RouterLink,
    SituacaoDoCalculoComponent,
    TotaisDoCalculoComponent,
  ],
  providers: [PedidoDoCalculoService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calculos-do-item.page.html',
  styleUrl: './calculos-do-item.page.css',
})
export class CalculosDoItemPage {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly injector = inject(Injector);
  private readonly permissoes = inject(PermissoesService);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly usuario = inject(UserContextService);
  private readonly areaDosTotais = viewChild<ElementRef<HTMLElement>>('areaDosTotais');

  protected readonly pedido = inject(PedidoDoCalculoService);
  protected readonly item = computed<ItemDaClassificacao>(() => ({
    processoId: this.parametros().get('id') ?? '',
    produtoId: this.parametros().get('produtoId') ?? '',
  }));
  private readonly chave = computed(() => `${this.item().processoId}/${this.item().produtoId}`);
  /** Com a pessoa, para a lista e a escolha não passarem de uma conta a outra. */
  protected readonly escopo = computed(() => {
    const pessoa = idDaContaAutenticada(this.usuario);
    return pessoa === null ? null : `${pessoa}|${this.chave()}`;
  });
  protected readonly versaoDaSituacao = signal(0);
  protected readonly podeCalcular = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.classificacaoCalcular),
  );

  private readonly previstos = useApiResource<ProdutosPrevistosDoProcessoDto>(() =>
    comRecusaNaTela(produtosPrevistosRequest(this.item().processoId, this.basePath)),
  );
  /** A consulta dos itens do edital pode ser recusada à conta: a tela segue sem o nome. */
  protected readonly nomeDoItem = computed(() => {
    const resultado = this.previstos.value();
    if (!resultado?.ok) return 'Cálculos deste item do edital.';
    const item = itensDaConsulta(resultado.data).find(({ id }) => id === this.item().produtoId);
    return item ? nomeDoItemDoResultado(item) : 'Cálculos deste item do edital.';
  });

  protected readonly lista = new ListaPorCursor<CalculoDaClassificacaoDoItem>({
    escopo: this.escopo,
    pedido: (pagina) => calculosDaClassificacaoRequest(this.item(), this.basePath, pagina),
  });
  protected readonly decisoes = new ListaPorCursor<DecisaoDeRecursoPorAplicar>({
    escopo: this.escopo,
    pedido: (pagina) => decisoesDeRecursoPorAplicarRequest(this.item(), this.basePath, pagina),
  });
  protected readonly emTela = calculoEmTela(this.escopo, this.lista);

  private readonly detalhe = useApiResource<DetalheDoCalculoDaClassificacao>(() => {
    const calculoId = this.emTela.id();
    return calculoId === null
      ? undefined
      : detalheDoCalculoRequest(this.item(), this.basePath, calculoId);
  });
  protected readonly registro = computed(
    () => `${this.item().processoId}|${this.item().produtoId}`,
  );
  protected readonly registroDosTotais = computed(() => {
    const calculoId = this.emTela.id();
    return calculoId === null ? null : `${this.registro()}|${calculoId}`;
  });
  protected readonly leituraDosTotais = acompanharLeituraDaTela(
    this.detalhe,
    () => this.areaDosTotais()?.nativeElement,
    { registro: this.registroDosTotais },
  );
  protected readonly calculo = computed(() => {
    const resultado = this.detalhe.value();
    return resultado?.ok ? resultado.data : null;
  });

  protected readonly calculoAberto = computed(() => {
    const calculo = this.calculo();
    if (calculo === null) return '';
    const publicacao = publicacaoDoItem(calculo.cicloDoItem);
    return `Cálculo nº ${calculo.numeroDoCalculo}${publicacao ? `, ${publicacao}` : ''}.`;
  });

  private readonly avisoDoPedido = linkedSignal({ source: this.chave, computation: () => '' });
  protected readonly aviso = computed(() =>
    this.pedido.enviando() ? 'Calculando a classificação…' : this.avisoDoPedido(),
  );

  constructor() {
    acompanharTrilha(
      computed(() => nomeDosPrevistos(this.previstos.value())),
      () => [nivelDaClassificacao(this.item().processoId), { label: 'Cálculo da classificação' }],
    );
    effect(() => {
      this.chave();
      untracked(() => this.pedido.recomecar());
    });
  }

  protected async calcular(): Promise<void> {
    if (this.pedido.enviando()) return;
    const chave = this.chave();
    this.avisoDoPedido.set('');
    await this.pedido.calcular(this.item());
    if (chave !== this.chave()) return;
    if (this.pedido.recusa()) return levarOFocoARecusa(this.injector, 'pedido-do-calculo');
    this.mostrarORecebido();
  }

  private mostrarORecebido(): void {
    const recebido = this.pedido.recebido();
    if (!recebido) return;
    const { id, numeroDoCalculo } = recebido.calculo;
    this.avisoDoPedido.set(
      recebido.novo
        ? `Cálculo nº ${numeroDoCalculo} registrado.`
        : `Nada mudou desde o cálculo nº ${numeroDoCalculo}.`,
    );
    this.emTela.escolher(id);
    this.lista.recomecar();
    this.versaoDaSituacao.update((versao) => versao + 1);
  }
}
