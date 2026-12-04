import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TextoFormatadoComponent } from '@uniplus/shared-ui/texto-formatado';

@Component({
  standalone: true,
  imports: [TextoFormatadoComponent],
  templateUrl: './demonstracao-do-texto-formatado.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemonstracaoDoTextoFormatadoPage {
  protected readonly texto = signal('');
  protected readonly falhou = signal(false);

  constructor() {
    inject(HttpClient)
      .get('/assets/demonstracao/texto-formatado.md', { responseType: 'text' })
      .subscribe({
        next: (texto) => this.texto.set(texto),
        error: () => this.falhou.set(true),
      });
  }
}
