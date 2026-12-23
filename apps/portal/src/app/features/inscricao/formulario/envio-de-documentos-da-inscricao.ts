import { Injectable, inject } from '@angular/core';
import { type Observable, firstValueFrom } from 'rxjs';
import {
  type ApiFailure,
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  SignedUploadClient,
} from '@uniplus/shared-core/http';
import { InscricoesApi } from '@uniplus/shared-data/selecao';
import type { EnvioDeDocumentos } from '@uniplus/shared-inscricao/formulario';

import {
  EnvioDeArquivos,
  type MeiosDoEnvio,
  semRespostaOuErroDoServidor,
} from './envio-de-arquivos';
import type { RotasDoEnvio } from './rotas-do-envio';

const NAO_ENCONTRADO = 404;
const CONFLITO = 409;
const CORRECAO_PENDENTE_NAO_ENCONTRADA =
  'uniplus.selecao.inscricao.correcao_pendente_nao_encontrada';

export type DesfechoDoDescarte = { ok: true } | { ok: false; mensagem: string };
export type EnvioDeDocumentosDoProcesso = EnvioDeDocumentos & {
  descartarAlteracoes(): Promise<DesfechoDoDescarte>;
  esquecerOQueFoiEnviado(): void;
};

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
    return new EnvioNoProcesso(meios, () => this.api.descartarAlteracoesDeArquivos(processoId));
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

function correcaoJaEncerrada(resultado: ApiFailure): boolean {
  return (
    resultado.status === NAO_ENCONTRADO &&
    resultado.problem.code === CORRECAO_PENDENTE_NAO_ENCONTRADA
  );
}

/** O envio da inscrição também desfaz, de uma vez, as mudanças de arquivo ainda não enviadas. */
class EnvioNoProcesso extends EnvioDeArquivos implements EnvioDeDocumentosDoProcesso {
  constructor(
    meios: MeiosDoEnvio,
    private readonly descartar: () => Observable<ApiResult<void>>,
  ) {
    super(meios);
  }

  descartarAlteracoes(): Promise<DesfechoDoDescarte> {
    return this.contando(() => this.descartarArquivos());
  }

  private async descartarArquivos(): Promise<DesfechoDoDescarte> {
    const resultado = await this.comandos.naFila(() => firstValueFrom(this.descartar()));
    if (resultado.ok || correcaoJaEncerrada(resultado)) {
      this.esquecerOQueFoiEnviado();
      this.revisaoAvancou();
      return { ok: true };
    }
    if (resultado.status === CONFLITO || semRespostaOuErroDoServidor(resultado.status)) {
      this.revisaoAvancou();
    }
    return { ok: false, mensagem: this.explicar(resultado.problem) };
  }
}
