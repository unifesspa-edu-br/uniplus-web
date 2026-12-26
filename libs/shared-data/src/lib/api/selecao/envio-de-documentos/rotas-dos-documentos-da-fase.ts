import { HttpContext } from '@angular/common/http';
import { RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, type ApiResult } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';

import type { DocumentosDaFaseAPublicarApi, FaseDoProcesso } from '@uniplus/shared-data/selecao';
import { PedidosComChave, type ComandosDoArquivo } from './pedidos-com-chave';
import type { PedidosDoArquivo, RotasDoEnvio } from './rotas-do-envio';

/** As rotas de documentos a publicar de uma fase, que a unidade que a conduz usa. */
export class RotasDosDocumentosDaFase implements RotasDoEnvio {
  constructor(
    private readonly api: DocumentosDaFaseAPublicarApi,
    private readonly fase: FaseDoProcesso,
  ) {}

  pedidosDe(): PedidosDoArquivo {
    return new PedidosComChave(this.comandos());
  }

  private comandos(): ComandosDoArquivo {
    const { api, fase } = this;
    return {
      iniciar: (arquivo, contexto) => api.iniciarEnvio(fase, arquivo, contexto),
      confirmar: (id, etag, contexto) => api.confirmarEnvio(fase, id, etag, contexto),
    };
  }

  consultarSituacao() {
    const contexto = new HttpContext().set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true);
    return firstValueFrom(this.api.listar(this.fase, contexto));
  }

  remover(documentoAPublicarId: string): Promise<ApiResult<void>> {
    return firstValueFrom(this.api.remover(this.fase, documentoAPublicarId));
  }
}
