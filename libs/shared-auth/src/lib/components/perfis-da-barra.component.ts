import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { AceitesPendentes, PerfisDeAcessoService } from '@uniplus/shared-auth/bootstrap';

/**
 * Linha do perfil no rodapé da barra lateral: o primeiro perfil concedido e `+N` quando há outros,
 * com os demais em texto visualmente oculto para o leitor de tela. Sem perfil, durante a carga ou
 * quando a consulta falha, mostra o `@usuário`.
 */
@Component({
  selector: 'auth-perfis-da-barra',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="perfis"
      role="group"
      [attr.aria-labelledby]="perfilId"
      data-testid="sidebar-user-perfil"
    >
      @if (resumo(); as perfil) {
        <span class="perfis__primeiro" [id]="perfilId">{{ perfil.primeiro }}</span>
        @if (perfil.pendente) {
          <span class="sr-only">, aguardando aceite do termo</span>
        }
        @if (perfil.demais.length) {
          <span class="perfis__demais" aria-hidden="true">+{{ perfil.demais.length }}</span>
          <span class="sr-only">, e mais: {{ perfil.demais.join(', ') }}</span>
        }
      } @else {
        <span class="perfis__primeiro" [id]="perfilId">&#64;{{ username() }}</span>
      }
    </span>
    @if (temPendente()) {
      <button type="button" class="btn btn--tertiary btn--sm" (click)="aceites.reabrir()">
        Ler e aceitar o termo
      </button>
    }
  `,
  // O texto herda o estilo de `.sidebar__user-info span`; o host some do layout para o `span`
  // continuar sendo o item da coluna. O primeiro perfil quebra sem comprimir o `+N`.
  styles: `
    :host {
      display: contents;
    }
    .perfis {
      display: flex;
      gap: 0.25em;
      min-width: 0;
      white-space: normal;
    }
    .perfis__primeiro {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .perfis__demais {
      flex-shrink: 0;
    }
  `,
})
export class PerfisDaBarraComponent {
  private static sequencia = 0;
  protected readonly perfilId = `perfil-da-barra-${++PerfisDaBarraComponent.sequencia}`;
  private readonly perfis = inject(PerfisDeAcessoService);
  protected readonly aceites = inject(AceitesPendentes);
  protected readonly temPendente = computed(() =>
    this.perfis.perfis().some((perfil) => perfil.aguardaAceiteDoTermo),
  );

  readonly username = input.required<string>();

  protected readonly resumo = computed(() => {
    const rotulos = this.perfis.rotulos();
    const perfis = this.perfis.perfis();
    const [primeiro, ...demais] = rotulos.map((rotulo, indice) =>
      indice > 0 && perfis[indice]?.aguardaAceiteDoTermo
        ? `${rotulo}, aguardando aceite do termo`
        : rotulo,
    );
    const pendente = this.perfis.perfis()[0]?.aguardaAceiteDoTermo ?? false;
    return this.perfis.estado() === 'carregada' && primeiro !== undefined
      ? { primeiro, demais, pendente }
      : null;
  });
}
