import type { HttpContext } from '@angular/common/http';
import { ChaveDeSubstituicao, comChave, type ApiResult } from '@uniplus/shared-core/http';
import type { IniciarEnvioDoDocumentoAPublicarDto } from '@uniplus/shared-data/selecao';
import type { Observable } from 'rxjs';

import type { ArquivoDeclarado, PedidosDoArquivo, SituacaoDoEnvio } from './rotas-do-envio';

/** As chamadas à API de um arquivo, na rota escolhida, com o contexto que leva a chave. */
export interface ComandosDoArquivo {
  iniciar(
    arquivo: ArquivoDeclarado,
    contexto: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDoDocumentoAPublicarDto>>;
  confirmar(
    documentoAPublicarId: string,
    etag: string,
    contexto: HttpContext,
  ): Observable<ApiResult<SituacaoDoEnvio>>;
}

/**
 * Os pedidos à API do envio de UM documento a publicar, escondendo de quem envia quando a
 * `Idempotency-Key` pode ser reaproveitada.
 *
 * Cada arquivo tem o seu: a chave segue o corpo, e dois arquivos em envio ao mesmo tempo não podem
 * dividir a chave de iniciação nem a de confirmação. Repetir a mesma iniciação ou a mesma
 * confirmação depois de uma resposta inconclusiva recebe o replay em vez de criar outro documento
 * imutável.
 */
export class PedidosComChave implements PedidosDoArquivo {
  private readonly chaveIniciacao = new ChaveDeSubstituicao();
  private readonly chaveConfirmacao = new ChaveDeSubstituicao();

  constructor(private readonly comandos: ComandosDoArquivo) {}

  iniciar({ nomeArquivo, tipoDeMidia }: ArquivoDeclarado) {
    const declarado = { nomeArquivo, tipoDeMidia };
    return comChave(this.chaveIniciacao, declarado, (contexto) =>
      this.comandos.iniciar(declarado, contexto),
    );
  }

  /** A API valida o conteúdo, calcula o hash e sela o documento. */
  confirmar(documentoAPublicarId: string, etag: string) {
    return comChave(this.chaveConfirmacao, { documentoAPublicarId, etag }, (contexto) =>
      this.comandos.confirmar(documentoAPublicarId, etag, contexto),
    );
  }
}
