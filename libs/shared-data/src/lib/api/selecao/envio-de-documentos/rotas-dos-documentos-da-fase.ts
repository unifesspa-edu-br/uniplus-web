import type { ApiResult } from '@uniplus/shared-core/http';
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
    return firstValueFrom(this.api.listar(this.fase));
  }

  remover(documentoAPublicarId: string): Promise<ApiResult<void>> {
    return firstValueFrom(this.api.remover(this.fase, documentoAPublicarId));
  }
}
