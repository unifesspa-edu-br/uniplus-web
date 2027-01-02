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
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type {
  ChamadaDoResultado,
  ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  IndisponivelPeloMotivoDirective,
  ListaDeDadosComponent,
} from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { rotuloDoAto } from '../../processo-seletivo/publicacoes/apresentacao-do-ato';
import { ArquivosDoAtoComponent } from '../../processo-seletivo/publicacoes/arquivos-do-ato.component';
import type { PoliticaParaConfirmar } from '../../processo-seletivo/publicacoes/previstos-do-edital';
import { PublicarDocumentoComponent } from '../../processo-seletivo/publicacoes/publicar-documento.component';
import { RotasDosArquivosDoAto } from '../../processo-seletivo/publicacoes/rotas-dos-arquivos-do-ato';
import { AberturaDeDocumento } from '../../processo-seletivo/wizard/shared/abertura-de-documento';
import { modoDaChamada } from './modo-da-chamada';
import { OQueImpedePublicarComponent } from './o-que-impede-publicar.component';

const JA_PUBLICADO = 'O resultado desta chamada já foi publicado. Veja o ato abaixo.';

/** O fim do recurso é o primeiro instante recusado. */
function prazoAberto({ recurso }: ConferenciaDoResultadoPreliminar): string | null {
  if (!recurso) return null;
  const inicio = formatarDataBr(recurso.inicioDaAdmissao, 'datetime');
  const fim = formatarDataBr(recurso.encerraEm, 'datetime');
  return `Recurso aceito a partir de ${inicio} e antes de ${fim}.`;
}

/** Publicar o resultado da chamada: o que impede, o botão e, depois, o ato publicado. */
@Component({
  selector: 'sel-publicacao-da-conferencia',
  standalone: true,
  imports: [
    AlertComponent,
    ArquivosDoAtoComponent,
    DadoDirective,
    IndisponivelPeloMotivoDirective,
    ListaDeDadosComponent,
    OQueImpedePublicarComponent,
    PublicarDocumentoComponent,
  ],
  providers: [AberturaDeDocumento],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicacao-da-conferencia.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class PublicacaoDaConferenciaComponent {
  readonly chamada = input.required<ChamadaDoResultado>();
  readonly conferencia = input.required<ConferenciaDoResultadoPreliminar>();
  readonly politica = input<PoliticaParaConfirmar | null>(null);
  /** `id` do texto que diz por que, com a conferência como está, não se publica. */
  readonly esperaDaConferencia = input<string | null>(null);
  /** Um pedido teve resposta que muda a conferência: ela precisa ser relida. */
  readonly respondido = output<void>();

  protected readonly abertura = inject(AberturaDeDocumento);
  private readonly rotas = inject(RotasDosArquivosDoAto);
  private readonly injetor = inject(Injector);
  private readonly destruicao = inject(DestroyRef);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  protected readonly rotuloDoAto = rotuloDoAto;
  protected readonly formatar = formatarDataBr;
  protected readonly aberto = signal(false);
  /** O formulário só existe depois do primeiro pedido, e fica: nele está o pedido sem resposta. */
  protected readonly pediuParaPublicar = signal(false);
  /** A publicação desta tela foi aceita, e o ato ainda pode não ter sido lido. */
  private readonly aceita = signal(false);
  protected readonly anuncio = signal('');
  protected readonly ato = computed(() => this.conferencia().ato ?? null);
  protected readonly publicado = computed(() => this.aceita() || this.ato() !== null);
  protected readonly podePublicar = computed(
    () => this.conferencia().podePublicar === true && !this.publicado(),
  );
  protected readonly prazo = computed(() => prazoAberto(this.conferencia()));
  private readonly modoAtual = computed(() =>
    modoDaChamada(this.chamada(), this.conferencia(), this.politica()),
  );
  /** O formulário aberto não perde o modo quando uma releitura já não traz a lista. */
  protected readonly modo = linkedSignal<
    ReturnType<typeof modoDaChamada>,
    ReturnType<typeof modoDaChamada>
  >({
    source: () => this.modoAtual(),
    computation: (atual, anterior) => atual ?? anterior?.value ?? null,
  });
  protected readonly motivoParaNaoPublicar = computed(
    () => this.esperaDaConferencia() ?? (this.modo() ? null : 'publicacao-sem-dados'),
  );
  private atoJaLido: boolean | null = null;

  constructor() {
    effect(() => {
      const lido = this.ato() !== null;
      untracked(() => this.acompanharOAto(lido));
    });
  }

  protected solicitar(): void {
    if (this.motivoParaNaoPublicar()) return;
    this.pediuParaPublicar.set(true);
    this.aberto.set(true);
  }

  protected concluir(): void {
    this.aceita.set(true);
    this.focarOResultado();
    this.respondido.emit();
  }

  protected readonly podeAbrir = (documentoId: string): boolean =>
    documentoId === this.ato()?.documentoPrincipal.documentoAPublicarId;

  protected async abrir(documentoAPublicarId: string): Promise<void> {
    const { processoId, faseId } = this.chamada();
    const documento = { processoId, faseId, documentoAPublicarId, publicaOProcesso: false };
    await this.abertura.abrir(documentoAPublicarId, {
      pedirAcesso: () => this.rotas.obterAcessoDoPublicado(documento),
      aindaVale: () => !this.destruicao.destroyed,
    });
  }

  /** O ato que aparece sem a publicação desta tela foi publicado por outro pedido. */
  private acompanharOAto(lido: boolean): void {
    const apareceu = lido && this.atoJaLido === false;
    this.atoJaLido = lido;
    if (!apareceu || this.aceita()) return;
    this.aberto.set(false);
    this.anuncio.set(JA_PUBLICADO);
    this.focarOResultado();
  }

  private focarOResultado(): void {
    afterNextRender(() => this.titulo()?.nativeElement.focus(), { injector: this.injetor });
  }
}
