import { Injectable, signal } from '@angular/core';
import type { ChamadaPublicadaDto } from '@uniplus/shared-data/ingresso';

/**
 * O que a API avisou ao publicar, para a tela da chamada mostrar logo depois. Não é lido de novo da
 * API: descartado ao sair da tela, para não mostrar um aviso que já pode ter sido resolvido.
 */
@Injectable({ providedIn: 'root' })
export class AvisosDaPublicacao {
  private readonly publicada = signal<ChamadaPublicadaDto | null>(null);

  guardar(chamada: ChamadaPublicadaDto): void {
    this.publicada.set(chamada);
  }

  daChamada(chamadaId: string): ChamadaPublicadaDto['avisosSobreAsBancas'] {
    const publicada = this.publicada();
    return publicada?.id === chamadaId ? publicada.avisosSobreAsBancas : undefined;
  }

  descartar(): void {
    this.publicada.set(null);
  }
}
