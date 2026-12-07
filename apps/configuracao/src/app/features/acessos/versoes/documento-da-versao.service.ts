import { SituacaoDoAnexo } from '@uniplus/shared-data/autorizacao';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  tituloDaFalha,
  falhaDoArmazenamento,
  type ProgressoDoEnvio,
  ProblemI18nService,
  SignedUploadClient,
  abrirAcessoComRecusa,
  enviarAoStorage,
  exigirEtagDoEnvio,
  isApiOk,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
  type VersaoPendenteDto,
} from '@uniplus/shared-data/autorizacao';

export type DesfechoDoDocumento =
  | { readonly ok: true }
  | { readonly ok: false; readonly mensagem: string };

const SEM_DOCUMENTO_A_ENVIAR = 'A versão não aguarda um documento.';

/**
 * O documento instituidor da versão: a API registra o documento e devolve a URL assinada, o
 * navegador envia o PDF direto ao armazenamento e a API recebe o ETag para mandá-lo à verificação.
 */
@Injectable({ providedIn: 'root' })
export class DocumentoDaVersaoService {
  private readonly api = inject(VersoesDoPerfilApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);

  /** Envia o PDF para a URL que a criação da versão devolveu e confirma o envio. */
  async enviar(
    envio: EnvioDoDocumentoDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoDocumento> {
    const armazenado = exigirEtagDoEnvio(await this.armazenar(envio, arquivo, aoAndar));
    if (!armazenado.ok) return falhaDoArmazenamento(armazenado, this.problemas);
    aoAndar('confirmando', 100);
    const confirmacao = await firstValueFrom(
      this.api.confirmarDocumento(envio.perfilId, envio.versaoId, armazenado.etag),
    );
    return isApiOk(confirmacao) ? { ok: true } : this.recusa(confirmacao.problem);
  }

  private armazenar(envio: EnvioDoDocumentoDto, arquivo: File, aoAndar: ProgressoDoEnvio) {
    const { urlDeEnvio, tipoDeMidia, expiraEm } = envio;
    return enviarAoStorage(
      this.armazenamento,
      { urlUpload: urlDeEnvio, contentTypeExigido: tipoDeMidia, expiraEm },
      arquivo,
      (percentual) => aoAndar('enviando', percentual),
    );
  }

  /**
   * Envia o PDF de uma versão pendente cujo documento ainda não seguiu: o que aguarda o envio ganha
   * outra URL, e o recusado pela verificação ganha outro documento.
   */
  async reenviar(
    perfilId: string,
    versao: VersaoPendenteDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoDocumento> {
    aoAndar('registrando', 0);
    const envio = await this.novoEnvio(perfilId, versao, arquivo);
    if (envio === null) return { ok: false, mensagem: SEM_DOCUMENTO_A_ENVIAR };
    return isApiOk(envio) ? this.enviar(envio.data, arquivo, aoAndar) : this.recusa(envio.problem);
  }

  /** Abre o documento verificado numa aba nova, pedindo a URL assinada no clique. */
  async abrir(perfilId: string, versaoId: string, aindaVale: () => boolean) {
    return abrirAcessoComRecusa(
      () => firstValueFrom(this.api.lerDocumento(perfilId, versaoId)),
      aindaVale,
      (problema) => this.texto(problema),
    );
  }

  private novoEnvio(
    perfilId: string,
    versao: VersaoPendenteDto,
    arquivo: File,
  ): Promise<ApiResult<EnvioDoDocumentoDto> | null> {
    const chave = withIdempotencyKey();
    if (versao.situacaoDoDocumento.codigo === SituacaoDoAnexo.RECUSADO) {
      return firstValueFrom(this.api.novoDocumento(perfilId, versao.versaoId, arquivo.size, chave));
    }
    return versao.situacaoDoDocumento.codigo === SituacaoDoAnexo.AGUARDANDO_ENVIO
      ? firstValueFrom(this.api.reemitirEnvio(perfilId, versao.versaoId, chave))
      : Promise.resolve(null);
  }

  private recusa(problema: ProblemDetails): DesfechoDoDocumento {
    return { ok: false, mensagem: this.texto(problema) };
  }

  private texto(problema: ProblemDetails): string {
    return tituloDaFalha(problema, this.problemas, this.notificacoes);
  }
}
