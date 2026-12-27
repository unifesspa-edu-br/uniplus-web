import { Injectable, inject } from '@angular/core';
import {
  ProblemI18nService,
  SignedUploadClient,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { RecursosDaInscricaoApi, type IdentificacaoDoRecurso } from '@uniplus/shared-data/selecao';
import { EnvioDeArquivos, type MeiosDoEnvio } from '../formulario/envio-de-arquivos';
import type { RotasDoEnvio } from '../formulario/rotas-do-envio';

@Injectable()
export class EnvioDeDocumentosDoRecurso {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly upload = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);

  paraORecurso(identificacao: IdentificacaoDoRecurso): EnvioDeArquivos {
    const meios: MeiosDoEnvio = {
      rotas: rotasDoRecurso(this.api, identificacao),
      upload: this.upload,
      obterAcesso: (arquivoId) => this.api.obterAcessoAoArquivo(identificacao, arquivoId),
      explicar: (problema) => this.mensagemDe(problema),
      oQueSeEnvia: 'o recurso',
    };
    return new EnvioDeArquivos(meios);
  }

  private mensagemDe(problema?: ProblemDetails): string {
    return (
      (problema && this.problemas.resolve(problema).title) || this.problemas.semResposta().title
    );
  }
}

function rotasDoRecurso(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): RotasDoEnvio {
  return {
    iniciar: (pedido, contexto) => api.iniciarEnvioDeDocumento(identificacao, pedido, contexto),
    confirmar: (arquivoId, pedido, contexto) =>
      api.confirmarEnvioDeDocumento(identificacao, arquivoId, pedido, contexto),
    remover: (arquivoId, contexto) => api.removerArquivo(identificacao, arquivoId, contexto),
  };
}
