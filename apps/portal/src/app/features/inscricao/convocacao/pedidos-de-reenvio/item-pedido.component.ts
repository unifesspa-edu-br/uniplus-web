import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';
import {
  type AlvoDoEnvio,
  EnvioDoDocumentoComponent,
  chaveDaExigencia,
} from '@uniplus/shared-inscricao/formulario';
import {
  AlertComponent,
  type RecusaDoCampo,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { type FormularioDoReenvio, documentoDoItem } from './documentos-do-reenvio';
import { type ItemNaTela, nomeComAPessoa } from './pedidos-por-formulario';

/**
 * Um item pedido de volta: o que é, o que quem analisa escreveu, em que situação está e, se ele é um
 * documento que ainda se pode reenviar, o envio do arquivo novo.
 */
@Component({
  selector: 'ptl-item-pedido',
  standalone: true,
  imports: [AlertComponent, EnvioDoDocumentoComponent, RecusaDoCampoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-pedido.component.html',
  styleUrl: './item-pedido.component.css',
})
export class ItemPedidoComponent {
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  readonly item = input.required<ItemNaTela>();
  /** O fim do prazo do pedido, por extenso. */
  readonly fimDoPrazo = input.required<string>();
  /** Nulo enquanto o formulário não foi lido: o item só se lê. */
  readonly formulario = input<FormularioDoReenvio | null>(null);
  readonly recusas = input<readonly RecusaDoCampo[]>([]);

  protected readonly documento = computed(() => {
    const formulario = this.formulario();
    return formulario ? documentoDoItem(this.item(), formulario.documentos) : null;
  });
  protected readonly alvo = computed<AlvoDoEnvio | null>(() => {
    const { documentoAReenviar, nome, pessoa } = this.item();
    if (documentoAReenviar === null) return null;
    const chave = chaveDaExigencia(documentoAReenviar);
    return { ...documentoAReenviar, chave, nome: nomeComAPessoa(nome, pessoa) };
  });
  /** O item já mudado pelo formulário pode não precisar de reenvio: o envio só abre a pedido. */
  protected readonly envioAberto = linkedSignal<boolean, boolean>({
    source: computed(
      () =>
        this.item().codigoDaSituacao !== Codigo.ALTERADO_NO_FORMULARIO ||
        (this.documento()?.temArquivoNovo ?? false),
    ),
    computation: (abre, anterior) => abre || (anterior?.value ?? false),
  });

  protected readonly idDoTexto = computed(() => `item-${this.item().itemDoPedidoId}-texto`);
  protected readonly idDaRecusa = computed(() =>
    this.recusas().length > 0 ? `item-${this.item().itemDoPedidoId}-recusa` : null,
  );
  protected readonly descricoes = computed(() =>
    idsDeDescricao(this.idDoTexto(), this.idDaRecusa()),
  );

  focar(): void {
    this.titulo().nativeElement.focus();
  }

  /** O botão sai da tela com o foco, que segue para o envio que ele abriu. */
  protected abrirOEnvio(): void {
    this.envioAberto.set(true);
    const focarOEnvio = (): void =>
      this.host.querySelector<HTMLElement>('ui-file-upload button')?.focus();
    afterNextRender(focarOEnvio, { injector: this.injector });
  }
}
