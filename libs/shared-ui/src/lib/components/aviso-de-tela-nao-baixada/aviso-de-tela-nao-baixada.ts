import { DOCUMENT, Location as LocalizacaoDoAngular } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationError, NavigationStart, Router } from '@angular/router';
import { AvisoDeFalhaAoCarregarComponent } from '../aviso-de-falha-ao-carregar/aviso-de-falha-ao-carregar';
import { ehFalhaDeDownloadDeTela } from './reconhecer-falha-de-download';

const TITULO = 'A tela não foi carregada';
const TEXTO =
  'Verifique sua conexão e recarregue a página. O que você preencheu e não salvou se perde.';
const ROTULO_CONTINUAR = 'Continuar nesta tela';

interface FalhaDeNavegacao {
  readonly url: string;
  readonly primeiraNavegacao: boolean;
}

function precisaRecarregarDepoisDeAssign(externo: string, barra: Pick<Location, 'href'>): boolean {
  const destino = new URL(externo, barra.href);
  const atual = new URL(barra.href);
  const mesmaPagina = destino.pathname === atual.pathname && destino.search === atual.search;
  return mesmaPagina && destino.hash !== '';
}

/**
 * Ouve o roteador e, quando uma tela ou a moldura não baixa, guarda o endereço pedido e mostra o
 * aviso. O endereço vem do evento de falha, não da barra, que o Angular já devolveu ao endereço
 * anterior. Uma navegação nova descarta a falha anterior. Recarregar só acontece depois que a
 * pessoa confirma, com o servidor respondendo.
 */
@Component({
  selector: 'ui-aviso-de-tela-nao-baixada',
  imports: [AvisoDeFalhaAoCarregarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-aviso-de-falha-ao-carregar
      [aberto]="aberto()"
      [titulo]="titulo"
      [texto]="texto"
      [rotuloDeContinuar]="rotuloDeContinuar()"
      (continuar)="continuarNaTelaAtual()"
      (recarregar)="recarregarNaTela()"
    />
  `,
})
export class AvisoDeTelaNaoBaixadaComponent {
  /** Verdadeiro enquanto outro diálogo está aberto; o aviso espera a vez dele. */
  readonly suspenso = input(false);
  protected readonly titulo = TITULO;
  protected readonly texto = TEXTO;
  private readonly falha = signal<FalhaDeNavegacao | null>(null);
  protected readonly aberto = computed(() => this.falha() !== null && !this.suspenso());
  protected readonly rotuloDeContinuar = computed(() => {
    const falha = this.falha();
    return falha && !falha.primeiraNavegacao ? ROTULO_CONTINUAR : null;
  });
  private readonly router = inject(Router);
  private readonly localizacao = inject(LocalizacaoDoAngular);
  private readonly documento = inject(DOCUMENT);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((evento) => this.tratarEvento(evento));
  }

  private tratarEvento(evento: unknown): void {
    if (evento instanceof NavigationStart) this.falha.set(null);
    if (evento instanceof NavigationError) this.registrarFalha(evento);
  }

  private registrarFalha(evento: NavigationError): void {
    if (!ehFalhaDeDownloadDeTela(evento.error)) return;
    this.falha.set({
      url: evento.url,
      primeiraNavegacao: this.router.lastSuccessfulNavigation() === null,
    });
  }

  protected continuarNaTelaAtual(): void {
    this.falha.set(null);
  }

  protected recarregarNaTela(): void {
    const falha = this.falha();
    if (!falha) return;
    const externo = this.localizacao.prepareExternalUrl(falha.url);
    const recarregarDepois = precisaRecarregarDepoisDeAssign(externo, this.documento.location);
    this.documento.location.assign(externo);
    if (recarregarDepois) this.documento.location.reload();
  }
}
