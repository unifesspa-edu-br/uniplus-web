import type { HttpContext } from '@angular/common/http';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type {
  ArquivoDaApresentacaoDto,
  ConfirmarEnvioDeDocumentoDaInscricaoRequest,
  IniciarEnvioDeDocumentoDaInscricaoDto,
  IniciarEnvioDeDocumentoDaInscricaoRequest,
} from '@uniplus/shared-data/selecao';

/** As chamadas à API que gravam um documento, já ligadas ao formulário a que ele pertence. */
export interface RotasDoEnvio {
  iniciar(
    pedido: IniciarEnvioDeDocumentoDaInscricaoRequest,
    contexto: HttpContext,
  ): Observable<ApiResult<IniciarEnvioDeDocumentoDaInscricaoDto>>;
  confirmar(
    arquivoId: string,
    pedido: ConfirmarEnvioDeDocumentoDaInscricaoRequest,
    contexto: HttpContext,
  ): Observable<ApiResult<ArquivoDaApresentacaoDto>>;
  remover(arquivoId: string, contexto: HttpContext): Observable<ApiResult<void>>;
}
