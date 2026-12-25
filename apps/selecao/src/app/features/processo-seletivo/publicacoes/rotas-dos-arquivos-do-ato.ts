import { Injectable, inject } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import {
  CODIGO_DE_DOCUMENTO_INEXISTENTE,
  RotasDosDocumentosDaFase,
  type RotasDoEnvio,
} from '@uniplus/shared-data/envio-de-documentos';
import {
  DocumentosDaFaseAPublicarApi,
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  type AcessoDocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { RotasDosDocumentosAPublicar } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';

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
