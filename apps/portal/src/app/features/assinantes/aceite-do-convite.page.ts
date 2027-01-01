import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import {
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  ListaDeDadosComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';
import { AceiteDoConvite, type SituacaoDoAceite } from './aceite-do-convite';
import { EVENTO_DE_CONVITE_RECEBIDO } from './referencia-do-convite';

/** As situações que trocam o conteúdo principal e levam o foco ao título. */
const FOCAM_O_TITULO: ReadonlySet<SituacaoDoAceite['tipo']> = new Set([
  'aceito',
  'falha',
  'indisponivel',
  'sem-armazenamento',
]);

/** Onde a pessoa cadastrada confirma o papel de assinante (UNI-REQ-0263). */
@Component({
  selector: 'ptl-aceite-do-convite',
  standalone: true,
  imports: [
    AlertComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ListaDeDadosComponent,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  providers: [AceiteDoConvite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: grid; gap: var(--space-4); justify-items: start; }',
  templateUrl: './aceite-do-convite.page.html',
})
export class AceiteDoConvitePage {
  protected readonly aceite = inject(AceiteDoConvite);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cabecalho = viewChild.required(PageHeaderComponent);
  private readonly tipo = computed(() => this.aceite.situacao().tipo);
  protected readonly anuncio = computed(() => textoDoAnuncio(this.aceite));
  protected readonly idDaMensagem = computed(() =>
    FOCAM_O_TITULO.has(this.tipo()) && this.tipo() !== 'falha' ? 'aceite-mensagem' : null,
  );
  protected readonly leitura = acompanharLeitura({
    falha: this.aceite.falha,
    pendente: this.aceite.lendo,
    recarregar: () => this.aceite.ler(),
    registro: this.aceite.referenciaAtual,
    destino: () => this.host.nativeElement.querySelector('h1'),
  });

  constructor() {
    this.acompanharLinksNovos();
    this.aceite.abrir();
    afterRenderEffect(() => {
      if (FOCAM_O_TITULO.has(this.tipo())) untracked(() => this.cabecalho().focar());
    });
  }

  private acompanharLinksNovos(): void {
    const abrir = (): void => this.aceite.abrir();
    window.addEventListener(EVENTO_DE_CONVITE_RECEBIDO, abrir);
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener(EVENTO_DE_CONVITE_RECEBIDO, abrir),
    );
  }
}

function textoDoAnuncio(aceite: AceiteDoConvite): string {
  const situacao = aceite.situacao();
  if (situacao.tipo === 'carregando') return 'Carregando o convite.';
  if (situacao.tipo !== 'convite') return '';
  if (aceite.enviando()) return 'Enviando o aceite.';
  return situacao.dadosMudaram
    ? 'Os dados do convite mudaram. Confira a unidade e aceite de novo.'
    : 'Convite carregado.';
}
