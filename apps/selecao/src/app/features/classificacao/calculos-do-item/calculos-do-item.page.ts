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
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  calculosDaClassificacaoRequest,
  detalheDoCalculoRequest,
  produtosPrevistosRequest,
  type CalculoDaClassificacaoDoItem,
  type DetalheDoCalculoDaClassificacao,
  type ItemDaClassificacao,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  EstadoDaLeituraComponent,
  LeituraPorCursor,
  PageHeaderComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { itensDaConsulta } from '../../processo-seletivo/publicacoes/previstos-do-edital';
import { nomeDoItemDoResultado } from '../item-do-resultado';
import { TotaisDoCalculoComponent } from '../totais-do-calculo/totais-do-calculo.component';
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
    EstadoDaLeituraComponent,
    ListaDeCalculosComponent,
    PageHeaderComponent,
    RecusaDoCalculoComponent,
    RouterLink,
    SituacaoDoCalculoComponent,
    TotaisDoCalculoComponent,
  ],
  providers: [PedidoDoCalculoService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calculos-do-item.page.html',
})
export class CalculosDoItemPage {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly injector = inject(Injector);
  private readonly permissoes = inject(PermissoesService);
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly areaDaLista = viewChild<ElementRef<HTMLElement>>('areaDaLista');
  private readonly areaDosTotais = viewChild<ElementRef<HTMLElement>>('areaDosTotais');

  protected readonly pedido = inject(PedidoDoCalculoService);
  protected readonly item = computed<ItemDaClassificacao>(() => ({
    processoId: this.parametros().get('id') ?? '',
    produtoId: this.parametros().get('produtoId') ?? '',
  }));
  private readonly chave = computed(() => `${this.item().processoId}/${this.item().produtoId}`);
  protected readonly versaoDaSituacao = signal(0);
  protected readonly podeCalcular = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.classificacaoCalcular),
  );

  private readonly previstos = useApiResource<ProdutosPrevistosDoProcessoDto>(() =>
    produtosPrevistosRequest(this.item().processoId, this.basePath),
  );
  /** O nome vem da lista do edital, que pede outra permissão: sem ela, a tela segue sem o nome. */
  protected readonly nomeDoItem = computed(() => {
    const resultado = this.previstos.value();
    if (!resultado?.ok) return 'Cálculos deste item do edital.';
    const item = itensDaConsulta(resultado.data).find(({ id }) => id === this.item().produtoId);
    return item ? nomeDoItemDoResultado(item) : 'Cálculos deste item do edital.';
  });

  protected readonly lista = new LeituraPorCursor<CalculoDaClassificacaoDoItem>({
    chave: this.chave,
    pedido: (pagina) => calculosDaClassificacaoRequest(this.item(), this.basePath, pagina),
    destino: () => this.areaDaLista()?.nativeElement,
  });
  protected readonly emTela = calculoEmTela(this.chave, this.lista);

  private readonly detalhe = useApiResource<DetalheDoCalculoDaClassificacao>(() => {
    const calculoId = this.emTela.id();
    return calculoId === null
      ? undefined
      : detalheDoCalculoRequest(this.item(), this.basePath, calculoId);
  });
  protected readonly leituraDosTotais = acompanharLeituraDaTela(
    this.detalhe,
    () => this.areaDosTotais()?.nativeElement,
  );
  protected readonly calculo = computed(() => {
    const resultado = this.detalhe.value();
    return resultado?.ok ? resultado.data : null;
  });

  private readonly avisoDoPedido = linkedSignal({ source: this.chave, computation: () => '' });
  protected readonly aviso = computed(() =>
    this.pedido.enviando() ? 'Calculando a classificação…' : this.avisoDoPedido(),
  );

  constructor() {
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
    this.lista.recarregar();
    this.versaoDaSituacao.update((versao) => versao + 1);
  }
}
