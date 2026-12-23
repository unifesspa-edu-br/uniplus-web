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

import { DadoPedidoComponent } from './dado-pedido.component';
import { documentoDoItem } from './documentos-do-reenvio';
import { type FormularioDoReenvio, saiuDoFormulario } from './formulario-do-reenvio';
import { type ItemNaTela, nomeComAPessoa } from './pedidos-por-formulario';

/**
 * Um item pedido de volta: o que é, o que quem analisa escreveu, em que situação está e, se ele ainda se
 * pode reenviar, o envio do arquivo novo ou o campo do dado.
 */
@Component({
  selector: 'ptl-item-pedido',
  standalone: true,
  imports: [
    AlertComponent,
    DadoPedidoComponent,
    EnvioDoDocumentoComponent,
    RecusaDoCampoComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-pedido.component.html',
  styleUrl: './item-pedido.component.css',
})
export class ItemPedidoComponent {
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly campoDoDado = viewChild(DadoPedidoComponent);

  readonly item = input.required<ItemNaTela>();
  /** O fim do prazo do pedido, por extenso. */
  readonly fimDoPrazo = input.required<string>();
  /** Nulo enquanto o formulário não foi lido: o item só se lê. */
  readonly formulario = input<FormularioDoReenvio | null>(null);
  readonly recusas = input<readonly RecusaDoCampo[]>([]);
  readonly mostrarPendencia = input(false);

  protected readonly documento = computed(() => {
    const formulario = this.formulario();
    return formulario ? documentoDoItem(this.item(), formulario.documentos) : null;
  });
  protected readonly dado = computed(() =>
    this.formulario()?.dados.get(this.item().itemDoPedidoId),
  );
  protected readonly saiuDoFormulario = computed(() => {
    const formulario = this.formulario();
    return formulario !== null && saiuDoFormulario(this.item(), formulario);
  });
  protected readonly nome = computed(() => nomeComAPessoa(this.item().nome, this.item().pessoa));
  protected readonly alvo = computed<AlvoDoEnvio | null>(() => {
    const { documentoAReenviar } = this.item();
    if (documentoAReenviar === null) return null;
    return {
      ...documentoAReenviar,
      chave: chaveDaExigencia(documentoAReenviar),
      nome: this.nome(),
    };
  });
  /** O item já mudado pelo formulário pode não precisar de reenvio: o envio só abre a pedido. */
  protected readonly envioAberto = linkedSignal<boolean, boolean>({
    source: computed(
      () =>
        this.item().codigoDaSituacao !== Codigo.ALTERADO_NO_FORMULARIO ||
        (this.documento()?.temArquivoNovo ?? this.dado()?.pronto ?? false),
    ),
    computation: (abre, anterior) => abre || (anterior?.value ?? false),
  });

  protected readonly idDoTexto = computed(() => `item-${this.item().itemDoPedidoId}-texto`);
  protected readonly idDaResposta = computed(() => `item-${this.item().itemDoPedidoId}-resposta`);
  protected readonly idDaRecusa = computed(() =>
    this.recusas().length > 0 ? `item-${this.item().itemDoPedidoId}-recusa` : null,
  );
  protected readonly descricoes = computed(() =>
    idsDeDescricao(this.idDoTexto(), this.idDaRecusa()),
  );

  focar(): void {
    this.titulo().nativeElement.focus();
  }

  /** Espera a tela marcar o que falta, para o foco cair no controle certo. */
  focarOCampoACorrigir(): void {
    afterNextRender(() => this.campoDoDado()?.focar(), { injector: this.injector });
  }

  /** O botão sai da tela com o foco, que segue para o envio ou para o campo que ele abriu. */
  protected abrirOEnvio(): void {
    this.envioAberto.set(true);
    afterNextRender(() => this.focarOEnvio(), { injector: this.injector });
  }

  private focarOEnvio(): void {
    const campo = this.campoDoDado();
    if (campo) campo.focar();
    else this.host.querySelector<HTMLElement>('ui-file-upload button')?.focus();
  }
}
