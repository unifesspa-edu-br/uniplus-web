import { Injectable, inject } from '@angular/core';
import {
  type ProblemDetails,
  ProblemI18nService,
  SignedUploadClient,
} from '@uniplus/shared-core/http';
import { InscricoesApi } from '@uniplus/shared-data/selecao';

import type { MeiosDoEnvio } from './envio-de-arquivos';
import { EnvioComDescarte, type EnvioDeDocumentosDoProcesso } from './envio-com-descarte';
import type { RotasDoEnvio } from './rotas-do-envio';

/** O envio dos documentos exigidos da inscrição. */
@Injectable()
export class EnvioDeDocumentosDaInscricao {
  private readonly api = inject(InscricoesApi);
  private readonly upload = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);

  /** O envio dos documentos da inscrição do candidato neste processo. */
  paraOProcesso(processoId: string): EnvioDeDocumentosDoProcesso {
    const meios: MeiosDoEnvio = {
      rotas: rotasDaInscricao(this.api, processoId),
      upload: this.upload,
      obterAcesso: (arquivoId) => this.api.obterAcessoDoArquivo(processoId, arquivoId),
      explicar: (problema) => this.mensagemDe(problema),
      oQueSeEnvia: 'a inscrição',
    };
    return new EnvioComDescarte(meios, () => this.api.descartarAlteracoesDeArquivos(processoId));
  }

  private mensagemDe(problema?: ProblemDetails): string {
    return problema ? this.problemas.resolve(problema).title : this.problemas.semResposta().title;
  }
}

function rotasDaInscricao(api: InscricoesApi, processoId: string): RotasDoEnvio {
  return {
    iniciar: (pedido, contexto) => api.iniciarEnvioDeDocumento(processoId, pedido, contexto),
    confirmar: (arquivoId, pedido, contexto) =>
      api.confirmarEnvioDeDocumento(processoId, arquivoId, pedido, contexto),
    remover: (arquivoId, contexto) =>
      api.removerArquivoDeDocumento(processoId, arquivoId, contexto),
  };
}
