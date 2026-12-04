import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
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

  constructor() {
    const exemplo = inject(ActivatedRoute).snapshot.data['exemplo'] as string;
    inject(HttpClient)
      .get('/assets/demonstracao/texto-formatado.md', { responseType: 'text' })
      .subscribe({
        next: (texto) => this.texto.set(texto),
        error: () => this.texto.set(exemplo),
      });
  }
}
