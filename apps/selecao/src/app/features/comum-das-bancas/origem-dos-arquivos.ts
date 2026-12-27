import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import type { FormaDeEntregaDoArquivo } from '@uniplus/shared-data/selecao';
import type { Observable } from 'rxjs';

/** O arquivo pedido e o que se quer fazer com ele. */
export interface EscolhaDoArquivo {
  readonly arquivoId: string;
  readonly forma: FormaDeEntregaDoArquivo;
}

/** De onde vêm os arquivos em tela. Cada tela da banca provê a sua. */
export abstract class OrigemDosArquivos {
  /** O endereço do arquivo do que está em tela no momento do pedido. */
  abstract acesso(escolha: EscolhaDoArquivo): Observable<ApiResult<{ readonly url: string }>>;

  /** Perdido o acesso, a tela retira os dados e devolve verdadeiro: nada se diz junto do arquivo. */
  abstract retirouPelaRecusa(problema: ProblemDetails): boolean;
}
