import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  tituloDaFalha,
  falhaDoArmazenamento,
  type ProgressoDoEnvio,
  type ApiResult,
  ProblemI18nService,
  SignedUploadClient,
  abrirAcessoComRecusa,
  enviarAoStorage,
  exigirEtagDoEnvio,
  isApiOk,
  type ProblemDetails,
  type ResultadoEnvio,
} from '@uniplus/shared-core/http';
import { idempotencyKey } from '@uniplus/shared-core/idempotency';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PedidosDeConcessaoApi, type AnexoParaEnvioDto } from '@uniplus/shared-data/autorizacao';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';

export type DesfechoDoAnexo =
  | { readonly ok: true }
  | { readonly ok: false; readonly mensagem: string };

/** O registro ficou sem desfecho: o anexo pode ou não ter sido registrado na API. */
type RegistroDoAnexo = { readonly fase: 'registro' };

/** A confirmação ficou sem desfecho: o anexo e o ETag já estão gravados no armazenamento. */
type ConfirmacaoDoAnexo = {
  readonly fase: 'confirmacao';
  readonly anexoId: string;
  readonly etag: string;
};

/** O que ficou sem desfecho na tentativa de anexar o arquivo ao pedido. */
type PendenciaDoAnexo = RegistroDoAnexo | ConfirmacaoDoAnexo;

/** Uma nova tentativa depende do mesmo objeto File para reconhecer a escolha anterior. */
@Injectable({ providedIn: 'root' })
export class AnexoDoPedidoService {
  private readonly pendencias = new EnvioPendente<PendenciaDoAnexo>();
  /** O objeto File guarda a escolha do anexo; um objeto novo é um pedido de anexo novo. */
  private readonly escolhas = new WeakMap<File, string>();
  private readonly api = inject(PedidosDeConcessaoApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);

  async anexar(
    pedidoId: string,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    const pendente = this.pendencias.abrir(this.alvoDe(pedidoId, arquivo));
    if (pendente !== null && pendente.fase === 'confirmacao') {
      aoAndar('confirmando', 100);
      return this.confirmar(pedidoId, pendente);
    }
    const registro = await this.registrar(pedidoId, arquivo, aoAndar);
    this.pendencias.concluir(registro);
    if (!isApiOk(registro)) return this.recusa(registro.problem);
    return this.enviarEConfirmar(pedidoId, registro.data, arquivo, aoAndar);
  }

  /**
   * Registra o anexo na API, sob a chave pendente do arquivo ou uma de reserva: sem desfecho, a
   * chave fica guardada, e a retentativa recebe o mesmo anexo em vez de um segundo.
   */
  private async registrar(
    pedidoId: string,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<ApiResult<AnexoParaEnvioDto>> {
    aoAndar('registrando', 0);
    return firstValueFrom(
      this.api.iniciarAnexo(pedidoId, arquivo.size, this.pendencias.contexto({ fase: 'registro' })),
    );
  }

  private async enviarEConfirmar(
    pedidoId: string,
    registro: AnexoParaEnvioDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    const envio = exigirEtagDoEnvio(await this.enviar(registro, arquivo, aoAndar));
    if (!envio.ok) return falhaDoArmazenamento(envio, this.problemas);
    aoAndar('confirmando', 100);
    return this.confirmar(pedidoId, {
      fase: 'confirmacao',
      anexoId: registro.id,
      etag: envio.etag,
    });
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

  /**
   * Informa o ETag à API, que manda o arquivo à verificação. A confirmação sem desfecho se repete
   * com a mesma identificação e o mesmo anexo e ETag; o sucesso ou a recusa 4xx encerram a pendência.
   */
  private async confirmar(
    pedidoId: string,
    pendente: ConfirmacaoDoAnexo,
  ): Promise<DesfechoDoAnexo> {
    const confirmacao = await firstValueFrom(
      this.api.confirmarAnexo(
        pedidoId,
        pendente.anexoId,
        pendente.etag,
        this.pendencias.contexto(pendente),
      ),
    );
    this.pendencias.concluir(confirmacao);
    return isApiOk(confirmacao) ? { ok: true } : this.recusa(confirmacao.problem);
  }

  /** O pedido e a escolha do arquivo formam o alvo; o mesmo objeto File repete o alvo e a chave. */
  private alvoDe(pedidoId: string, arquivo: File): string {
    const escolha = this.escolhas.get(arquivo) ?? idempotencyKey.create();
    this.escolhas.set(arquivo, escolha);
    return `${pedidoId}/${escolha}`;
  }

  private recusa(problema: ProblemDetails): DesfechoDoAnexo {
    return { ok: false, mensagem: this.texto(problema) };
  }

  private texto(problema: ProblemDetails): string {
    return tituloDaFalha(problema, this.problemas, this.notificacoes);
  }
}
