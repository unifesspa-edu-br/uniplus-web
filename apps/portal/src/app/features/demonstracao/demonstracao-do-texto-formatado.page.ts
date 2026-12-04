import { ChangeDetectionStrategy, Component, inject, NgZone, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TextoFormatadoComponent } from '@uniplus/shared-ui/texto-formatado';

@Component({
  standalone: true,
  imports: [TextoFormatadoComponent],
  templateUrl: './demonstracao-do-texto-formatado.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemonstracaoDoTextoFormatadoPage {
  protected readonly texto = signal('');
  private readonly zona = inject(NgZone);

  constructor() {
    const exemplo = inject(ActivatedRoute).snapshot.data['exemplo'] as string;
    void this.carregarTexto(exemplo);
  }

  private async carregarTexto(exemplo: string): Promise<void> {
    try {
      const resposta = await fetch('/assets/demonstracao/texto-formatado.md');
      if (!resposta.ok) throw new Error('Falha ao carregar texto');
      const texto = await resposta.text();
      this.zona.run(() => this.texto.set(texto));
    } catch {
      this.zona.run(() => this.texto.set(exemplo));
    }
  }
}
