import { Injectable, inject } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  DocumentosDaFaseAPublicarApi,
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  type AcessoDocumentoAPublicarDto,
  type FaseDoProcesso,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { RotasDosDocumentosAPublicar } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import { PedidosComChave, type ComandosDoArquivo } from '../wizard/shared/pedidos-com-chave';
import {
  CODIGO_DE_DOCUMENTO_INEXISTENTE,
  type PedidosDoArquivo,
  type RotasDoEnvio,
} from '../wizard/shared/rotas-do-envio';

class RotasDosDocumentosDaFase implements RotasDoEnvio {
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

/** Um documento já publicado, com o que decide por qual rota a pessoa o abre. */
export interface DocumentoPublicado {
  readonly processoId: string;
  readonly documentoAPublicarId: string;
  /** A fase do item que o publicou, quando a pessoa publica nela. */
  readonly faseId: string | null;
  readonly publicaOProcesso: boolean;
}

/**
 * Por onde vão os arquivos de um ato. É o único lugar que escolhe: o ato de uma fase usa a rota dela,
 * que pede a permissão de publicar na unidade que a conduz; o ato sem fase, a rota do processo.
 */
@Injectable({ providedIn: 'root' })
export class RotasDosArquivosDoAto {
  private readonly doProcesso = inject(DocumentosEAtosDoProcessoApi);
  private readonly daFase = inject(DocumentosDaFaseAPublicarApi);

  para(processoId: string, faseId: string | null): RotasDoEnvio {
    if (faseId !== null) {
      return new RotasDosDocumentosDaFase(this.daFase, { processoId, faseId });
    }
    const finalidade = FinalidadeDoDocumentoCodigo.DOCUMENTO_DE_ATO;
    return new RotasDosDocumentosAPublicar(this.doProcesso, processoId, finalidade);
  }

  /** O acesso de leitura a um documento confirmado, pela mesma rota por onde ele foi enviado. */
  obterAcesso(
    processoId: string,
    faseId: string | null,
    documentoAPublicarId: string,
  ): Promise<ApiResult<AcessoDocumentoAPublicarDto>> {
    const pedido =
      faseId === null
        ? this.doProcesso.obterAcessoDocumentoAPublicar(processoId, documentoAPublicarId)
        : this.daFase.obterAcesso({ processoId, faseId }, documentoAPublicarId);
    return firstValueFrom(pedido);
  }

  /**
   * O acesso a um documento já publicado. O arquivo de uma fase pode ter sido enviado pela rota do
   * processo, e a da fase não o encontra: quem publica o processo o abre por lá.
   */
  async obterAcessoDoPublicado({
    processoId,
    documentoAPublicarId,
    faseId,
    publicaOProcesso,
  }: DocumentoPublicado): Promise<ApiResult<AcessoDocumentoAPublicarDto>> {
    const resposta = await this.obterAcesso(processoId, faseId, documentoAPublicarId);
    const soNoProcesso =
      faseId !== null &&
      publicaOProcesso &&
      !resposta.ok &&
      resposta.problem.code === CODIGO_DE_DOCUMENTO_INEXISTENTE;
    return soNoProcesso ? this.obterAcesso(processoId, null, documentoAPublicarId) : resposta;
  }
}
