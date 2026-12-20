import { Injectable, inject, signal } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { DefinirPreenchimentoDasVagasRequest } from '@uniplus/shared-data/selecao';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import type { ResultadoGravacaoComInconclusiva } from '../../../shared/gravacao/resultado-da-gravacao';

@Injectable()
export class GravacaoDoPreenchimento {
  private readonly cadastro = inject(CadastroInicial);
  readonly recusa = signal<ProblemDetails | null>(null);

  async gravar(
    processoId: string,
    bloco: DefinirPreenchimentoDasVagasRequest | null,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    this.recusa.set(null);
    if (bloco === null) return { ok: true };
    const resultado = await this.cadastro.definirPreenchimentoDasVagas(processoId, bloco);
    if (!resultado.ok) this.recusa.set(resultado.problem);
    return resultado;
  }
}
