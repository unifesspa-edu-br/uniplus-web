import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { AvisoDeFalhaAoCarregarComponent } from '../aviso-de-falha-ao-carregar/aviso-de-falha-ao-carregar';
import { JanelaDeAceiteComponent } from '../janela-de-aceite/janela-de-aceite.component';
import type { EstadoDaJanelaDeAceite } from '../janela-de-aceite/janela-de-aceite.component';

/**
 * A janela de aceite do termo, baixada só quando é preciso, e o aviso de quando ela não chega. Só a
 * janela pode ser usada dentro do `@defer`: usada fora dele, ela volta para o pacote inicial.
 *
 * O Angular não repete um `@defer` que falhou, por isso o aviso oferece recarregar a página.
 */
@Component({
  selector: 'ui-aceite-do-termo',
  imports: [AvisoDeFalhaAoCarregarComponent, JanelaDeAceiteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @defer (when estado().tipo !== 'fechada') {
      <ui-janela-de-aceite
        [estado]="estado()"
        (aceitar)="aceitar.emit()"
        (continuarSem)="continuarSem.emit()"
        (tentarNovamente)="tentarNovamente.emit()"
      />
    } @error {
      <ui-aviso-de-falha-ao-carregar
        titulo="O termo não foi carregado"
        texto="Verifique sua conexão e recarregue a página. O que você preencheu e não salvou se perde."
        rotuloDeContinuar="Continuar sem as ações do perfil protegido"
        [aberto]="haTermoAApresentar()"
        (continuar)="continuarSem.emit()"
        (recarregar)="recarregar()"
      />
    }
  `,
})
export class AceiteDoTermoComponent {
  private readonly documento = inject(DOCUMENT);

  readonly estado = input.required<EstadoDaJanelaDeAceite>();
  readonly aceitar = output<void>();
  readonly continuarSem = output<void>();
  readonly tentarNovamente = output<void>();

  /** Durante a consulta ainda não se sabe se há termo: o aviso apareceria e sumiria. */
  protected readonly haTermoAApresentar = computed(() => {
    const { tipo } = this.estado();
    return tipo === 'apresentando' || tipo === 'indisponivel';
  });

  protected recarregar(): void {
    this.documento.location.reload();
  }
}
