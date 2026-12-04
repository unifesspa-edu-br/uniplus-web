import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  untracked,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AceitesPendentes,
  AuthService,
  PerfisDeAcessoService,
  PermissoesService,
  MotivoDoAcessoNegadoService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';

/**
 * Página de "Acesso negado" (HTTP 403). Exibida quando um usuário
 * autenticado tenta acessar uma rota para a qual não possui a role
 * requerida — cenário comum quando a SPA aplica `fullScopeAllowed=false`
 * + `scopeMappings` por client.
 *
 * Não redireciona para login automaticamente (diferente de 401): o usuário já
 * está autenticado; precisa de outra conta ou de solicitação de papel.
 *
 * Encerrar a sessão é a saída que vale em qualquer app. Voltar a alguma rota
 * só vale onde houver uma alcançável sem a role que faltou — nos apps
 * administrativos a raiz é protegida pelo mesmo guard que trouxe o usuário
 * aqui, e mandá-lo para lá o traria de volta. Por isso o destino é declarado
 * por quem monta a rota, em `data.rotaDeVolta`, e não presumido.
 *
 * Quando a API recusou com um `detail`, ele aparece abaixo do texto padrão, em parágrafo
 * próprio, lido na ordem da página; sem `detail`, a recarga ou o acesso direto mostram só o texto padrão.
 *
 * O conteúdo projetado aparece antes das ações: quem monta a rota acrescenta
 * o que for próprio do seu domínio sem que esta lib passe a conhecê-lo.
 */
@Component({
  selector: 'auth-access-denied',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main role="main" class="ui-access-denied">
      <div class="empty-state empty-state--error">
        <div class="empty-state__icon" aria-hidden="true">!</div>
        <h1 class="empty-state__title">Acesso negado</h1>
        <p class="empty-state__desc">Sua conta não possui permissão para acessar esta área.</p>
        @if (motivo(); as texto) {
          <p class="empty-state__desc ui-access-denied__motivo">{{ texto }}</p>
        }
        @if (user(); as profile) {
          <p class="u-caption">
            Conectado como <strong>{{ profile.username }}</strong
            >.
          </p>
        }
        @if (perfis.perfis().some(aguardaAceite)) {
          <p>Seu acesso a este perfil aguarda o aceite do termo.</p>
          <button type="button" class="btn btn--secondary" (click)="aceites.reabrir()">
            Ler e aceitar o termo
          </button>
        }
        <ng-content />
        <div class="ui-access-denied__acoes">
          @if (rotaDeVolta(); as rota) {
            @if (!ocultarRotaDeVolta()) {
              <a class="btn btn--tertiary" [routerLink]="rota">{{ rotuloDaRotaDeVolta() }}</a>
            }
          }
          <button
            type="button"
            class="btn"
            [disabled]="saindo()"
            [attr.aria-busy]="saindo() || null"
            (click)="sair()"
          >
            {{ saindo() ? 'Saindo…' : 'Sair' }}
          </button>
        </div>
      </div>
    </main>
  `,
})
export class AccessDeniedComponent {
  protected readonly aceites = inject(AceitesPendentes);
  protected readonly perfis = inject(PerfisDeAcessoService);
  protected readonly aguardaAceite = (perfil: { aguardaAceiteDoTermo: boolean }) =>
    perfil.aguardaAceiteDoTermo;
  private readonly permissoes = inject(PermissoesService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly userContext = inject(UserContextService);

  private readonly motivoDoAcessoNegado = inject(MotivoDoAcessoNegadoService);

  protected readonly user = this.userContext.user;

  /** O `detail` da API no 403; vale só para esta recusa e some ao sair da página. */
  protected readonly motivo = this.motivoDoAcessoNegado.motivo;

  constructor() {
    let anterior = this.aceites.aceitesRegistrados();
    effect(() => {
      const atual = this.aceites.aceitesRegistrados();
      if (atual > anterior) untracked(() => void this.voltarAposAceite());
      anterior = atual;
    });
    inject(DestroyRef).onDestroy(() => this.motivoDoAcessoNegado.limpar());
  }

  /**
   * Rota alcançável sem a role que faltou, declarada por quem monta a rota de
   * acesso negado. Ausente, a tela oferece apenas a saída.
   */
  protected readonly rotaDeVolta = signal<string | null>(
    (inject(ActivatedRoute).snapshot.data['rotaDeVolta'] as string | undefined) ?? null,
  ).asReadonly();

  /**
   * Suprime o link de volta quando quem monta a rota sabe que ele levaria a outra recusa; o motivo
   * e a orientação entram pelo conteúdo projetado.
   */
  readonly ocultarRotaDeVolta = input(false);

  /** Texto do link para a rota de volta; o padrão serve ao início do app. */
  protected readonly rotuloDaRotaDeVolta = signal<string>(
    (inject(ActivatedRoute).snapshot.data['rotuloDaRotaDeVolta'] as string | undefined) ??
      'Voltar ao início',
  ).asReadonly();

  /** Encerramento em curso, para não disparar duas vezes no mesmo clique duplo. */
  protected readonly saindo = signal(false);

  private async voltarAposAceite(): Promise<void> {
    await this.permissoes.recarregar();
    await this.router.navigateByUrl('/');
  }

  protected async sair(): Promise<void> {
    if (this.saindo()) return;
    this.saindo.set(true);
    try {
      await this.authService.logout();
    } finally {
      this.saindo.set(false);
    }
  }
}
