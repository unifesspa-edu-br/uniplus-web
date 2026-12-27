import { Injectable, inject } from '@angular/core';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import { CadastrosDaBancaApi } from '@uniplus/shared-data/selecao';
import { EMPTY, type Observable } from 'rxjs';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import {
  type EscolhaDoArquivo,
  OrigemDosArquivos,
} from '../../comum-das-bancas/origem-dos-arquivos';
import { LeituraDoCadastro } from './leitura-do-cadastro';
import { retiradaPeloArquivo } from './recusa-do-arquivo';

/** Os arquivos do cadastro aberto. Perdido o acesso a ele, os dados não ficam na tela. */
@Injectable()
export class OrigemDosArquivosDoCadastro extends OrigemDosArquivos {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly leitura = inject(LeituraDoCadastro);

  override acesso(escolha: EscolhaDoArquivo): Observable<ApiResult<{ readonly url: string }>> {
    const emTela = this.leitura.emTela();
    if (!emTela) return EMPTY;
    const { local, avaliacaoId } = emTela;
    return this.api.obterAcessoAoArquivo(local, { avaliacaoId, ...escolha });
  }

  override retirouPelaRecusa(problema: ProblemDetails): boolean {
    // Negada só a ação, o acesso ao cadastro é conferido antes de qualquer retirada.
    if (ehRecusaSoDaAcao(problema)) void this.leitura.conferirAcesso();
    const retirada = retiradaPeloArquivo(problema);
    if (retirada) this.leitura.retirar(retirada);
    return retirada !== null;
  }
}
