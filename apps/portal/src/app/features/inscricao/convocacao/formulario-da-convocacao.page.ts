import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';
import {
  type DocumentoExigido,
  FormularioDoCandidatoComponent,
} from '@uniplus/shared-inscricao/formulario';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  RegiaoDeAvisoComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { codigoComNome } from '@uniplus/shared-utils';

import { respostasFixasDaConta } from '../formulario/respostas-da-conta';
import { DiaDaConvocacao } from './dia-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

/**
 * Um formulário que a convocação pede, como a habilitação: o curso e a modalidade da convocação, em que
 * ponto está o prazo de envio e, com o prazo aberto, o formulário com o que a pessoa já respondeu. O que
 * ela digita fica só na memória da página.
 */
@Component({
  selector: 'ptl-formulario-da-convocacao-page',
  standalone: true,
  imports: [
    AlertComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    FormularioDoCandidatoComponent,
    IndicadorDaLeituraDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    RegiaoDeAvisoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LeituraDaConvocacao, DiaDaConvocacao],
  templateUrl: './formulario-da-convocacao.page.html',
  styleUrl: './formulario-da-convocacao.page.css',
})
export class FormularioDaConvocacaoPage {
  private readonly usuario = inject(UserContextService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cabecalho = viewChild.required(PageHeaderComponent);
  protected readonly leitura = inject(LeituraDaConvocacao);
  protected readonly dia = inject(DiaDaConvocacao);
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();

  readonly processoId = input.required<string>();
  readonly convocacaoId = input.required<string>();
  /** O código do formulário na convocação. */
  readonly codigo = input.required<string>();

  private readonly pedido = computed<IdentificacaoDoFormularioDaConvocacao>(() => ({
    processoSeletivoId: this.processoId(),
    convocacaoId: this.convocacaoId(),
    formularioCodigo: this.codigo(),
  }));

  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const estado = this.leitura.estado();
      return estado.tipo === 'falha' ? estado.mensagem : null;
    }),
    pendente: computed(() => this.leitura.estado().tipo === 'carregando'),
    recusada: computed(() => this.leitura.estado().tipo === 'inexistente'),
    recarregar: () => this.leitura.abrir(this.pedido()),
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  protected readonly respostasFixas = computed(() =>
    respostasFixasDaConta(
      this.usuario.user(),
      this.leitura.carregada()?.formulario.formulario ?? null,
    ),
  );
  protected readonly modalidade = computed(() => {
    const convocacao = this.leitura.carregada()?.convocacao;
    return convocacao ? codigoComNome(convocacao.modalidadeCodigo, convocacao.modalidadeNome) : '';
  });

  protected readonly DOCUMENTOS_FORA_DA_PAGINA: readonly DocumentoExigido[] = [];

  constructor() {
    this.abrirOFormularioDoEndereco();
    this.anunciarASituacao();
  }

  /** O roteador reaproveita a página ao ir de uma convocação para outra: cada endereço abre de novo. */
  private abrirOFormularioDoEndereco(): void {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => this.leitura.abrir(pedido));
      afterNextRender(() => this.cabecalho().focar(), { injector: this.injector });
    });
  }

  private anunciarASituacao(): void {
    effect(() => {
      const situacao = this.leitura.carregada()?.situacao;
      if (situacao) untracked(() => this.anuncio.dizer(`${situacao.titulo}. ${situacao.texto}`));
    });
  }
}
