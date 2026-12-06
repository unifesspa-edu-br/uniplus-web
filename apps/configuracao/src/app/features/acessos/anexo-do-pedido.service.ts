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
  isApiOk,
  type ProblemDetails,
  type ResultadoEnvio,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PedidosDeConcessaoApi, type AnexoParaEnvioDto } from '@uniplus/shared-data/autorizacao';

export type DesfechoDoAnexo =
  | { readonly ok: true }
  | { readonly ok: false; readonly mensagem: string };

/**
 * Anexa o PDF a um pedido: a API registra o anexo e devolve a URL assinada, o navegador envia os
 * bytes direto ao armazenamento e a API recebe o ETag para mandar o arquivo à verificação.
 */
@Injectable({ providedIn: 'root' })
export class AnexoDoPedidoService {
  private readonly api = inject(PedidosDeConcessaoApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);

  async anexar(
    pedidoId: string,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    aoAndar('registrando', 0);
    const registro = await firstValueFrom(
      this.api.iniciarAnexo(pedidoId, arquivo.size, withIdempotencyKey()),
    );
    if (!isApiOk(registro)) return this.recusa(registro.problem);
    return this.enviarEConfirmar(pedidoId, registro.data, arquivo, aoAndar);
  }

  private async enviarEConfirmar(
    pedidoId: string,
    registro: AnexoParaEnvioDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    const envio = await this.enviar(registro, arquivo, aoAndar);
    if (!envio.ok) return falhaDoArmazenamento(envio, this.problemas);
    // Sem o ETag a API não tem como fixar a versão do objeto que a verificação confere.
    if (envio.etag === null) return { ok: false, mensagem: this.problemas.semResposta().title };
    aoAndar('confirmando', 100);
    return this.confirmar(pedidoId, registro.id, envio.etag);
  }

  /** Abre o anexo verificado numa aba nova, pedindo a URL assinada no clique. */
  async abrir(pedidoId: string, anexoId: string, aindaVale: () => boolean) {
    return abrirAcessoComRecusa(
      () => firstValueFrom(this.api.acessoAoAnexo(pedidoId, anexoId)),
      aindaVale,
      (problema) => this.texto(problema),
    );
  }

  /** Envia os bytes direto ao armazenamento, pela URL assinada que a API devolveu no registro. */
  private enviar(
    registro: AnexoParaEnvioDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<ResultadoEnvio> {
    const { urlDeEnvio, tipoDeMidia, expiraEm } = registro;
    return enviarAoStorage(
      this.armazenamento,
      { urlUpload: urlDeEnvio, contentTypeExigido: tipoDeMidia, expiraEm },
      arquivo,
      (percentual) => aoAndar('enviando', percentual),
    );
  }

  /** Informa o ETag à API, que manda o arquivo à verificação. */
  private async confirmar(
    pedidoId: string,
    anexoId: string,
    etag: string,
  ): Promise<DesfechoDoAnexo> {
    const confirmacao = await firstValueFrom(
      this.api.confirmarAnexo(pedidoId, anexoId, etag, withIdempotencyKey()),
    );
    return isApiOk(confirmacao) ? { ok: true } : this.recusa(confirmacao.problem);
  }

  private recusa(problema: ProblemDetails): DesfechoDoAnexo {
    return { ok: false, mensagem: this.texto(problema) };
  }

  private texto(problema: ProblemDetails): string {
    return tituloDaFalha(problema, this.problemas, this.notificacoes);
  }
}
