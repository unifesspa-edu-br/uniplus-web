import { Injectable, computed, inject, signal } from '@angular/core';

import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';

@Injectable()
export class DescarteDasAlteracoesDeArquivos {
  private readonly gravacao = inject(GravacaoDaInscricao);
  private readonly anuncio = inject(AnuncioDaInscricao);
  readonly ocupado = signal(false);
  readonly erro = signal<string | null>(null);
  readonly indisponivel = computed(() => this.gravacao.bloqueada() && !this.ocupado());

  async descartar(): Promise<boolean> {
    if (this.ocupado() || this.indisponivel()) return false;
    const envio = this.gravacao.envioDeDocumentos();
    if (envio === null) return false;
    this.erro.set(null);
    this.ocupado.set(true);
    try {
      const resultado = await envio.descartarAlteracoes();
      if (!resultado.ok) this.erro.set(resultado.mensagem);
      else this.anuncio.dizer('Alterações de arquivos descartadas. Vale o seu último envio.');
      return resultado.ok;
    } finally {
      this.ocupado.set(false);
    }
  }
}
