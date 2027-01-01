import { Injectable, inject } from '@angular/core';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import { ReexamesDeRecursoApi } from '@uniplus/shared-data/selecao';
import { EMPTY, type Observable } from 'rxjs';

import {
  type EscolhaDoArquivo,
  OrigemDosArquivos,
} from '../../comum-das-bancas/origem-dos-arquivos';
import { ARQUIVO_NAO_ENCONTRADO } from '../../comum-das-bancas/recusa-do-arquivo';
import { LeituraDoReexame } from './leitura-do-reexame';
import { retiradaPorFaltaDeAcesso } from './textos-do-reexame';

/** Os arquivos reenviados no recurso. Perdido o acesso, os dados não ficam na tela. */
@Injectable()
export class ArquivosDoReexame extends OrigemDosArquivos {
  private readonly api = inject(ReexamesDeRecursoApi);
  private readonly leitura = inject(LeituraDoReexame);

  override acesso(escolha: EscolhaDoArquivo): Observable<ApiResult<{ readonly url: string }>> {
    const emTela = this.leitura.emTela();
    if (!emTela) return EMPTY;
    const { local, recursoId } = emTela;
    return this.api.obterAcessoAoArquivo(local, { recursoId, ...escolha });
  }

  override retirouPelaRecusa(problema: ProblemDetails): boolean {
    if (problema.code === ARQUIVO_NAO_ENCONTRADO) return false;
    const retirada = retiradaPorFaltaDeAcesso(problema);
    if (retirada) this.leitura.retirar(retirada);
    return retirada !== null;
  }
}
