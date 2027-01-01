import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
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
import { NotificationService } from '@uniplus/shared-core/notifications';
import { PedidosDeConcessaoApi, type AnexoParaEnvioDto } from '@uniplus/shared-data/autorizacao';
import { textoDaFalha as traduzirFalha, type FalhaDoEnvio } from '../../shared/escrita';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';

export type DesfechoDoAnexo = { readonly ok: true } | ({ readonly ok: false } & FalhaDoEnvio);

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
  private readonly pendencias = new WeakMap<File, Map<string, EnvioPendente<PendenciaDoAnexo>>>();
  private readonly api = inject(PedidosDeConcessaoApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);

  async anexar(
    pedidoId: string,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    const envioPendente = this.pendenciaDe(pedidoId, arquivo);
    const pendente = envioPendente.abrir(pedidoId);
    if (pendente?.fase === 'confirmacao')
      return this.confirmar(pedidoId, pendente, envioPendente, aoAndar);
    const registro = await this.registrar(pedidoId, arquivo, aoAndar, envioPendente);
    if (!isApiOk(registro)) return this.recusa(registro.problem);
    return this.enviarEConfirmar(registro.data, arquivo, aoAndar, (confirmacao) =>
      this.confirmar(pedidoId, confirmacao, envioPendente, aoAndar),
    );
  }

  /**
   * Registra o anexo na API, sob a chave pendente do arquivo ou uma de reserva: sem desfecho, a
   * chave fica guardada, e a retentativa recebe o mesmo anexo em vez de um segundo.
   */
  private async registrar(
    pedidoId: string,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
    envioPendente: EnvioPendente<PendenciaDoAnexo>,
  ): Promise<ApiResult<AnexoParaEnvioDto>> {
    aoAndar('registrando', 0);
    const registro = await firstValueFrom(
      this.api.iniciarAnexo(pedidoId, arquivo.size, envioPendente.contexto({ fase: 'registro' })),
    );
    envioPendente.concluir(registro);
    return registro;
  }

  private async enviarEConfirmar(
    registro: AnexoParaEnvioDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
    confirmar: (pendente: ConfirmacaoDoAnexo) => Promise<DesfechoDoAnexo>,
  ): Promise<DesfechoDoAnexo> {
    const envio = exigirEtagDoEnvio(await this.enviar(registro, arquivo, aoAndar));
    if (!envio.ok) return falhaDoArmazenamento(envio, this.problemas);
    return confirmar({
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
      (problema) => this.textoDaFalha({ problema }),
    );
  }

  /** Traduz a falha do anexo e a avisa quando é do servidor; chamar só quando ela ainda vale. */
  textoDaFalha(falha: FalhaDoEnvio): string {
    return traduzirFalha(falha, this.problemas, this.notificacoes);
  }

  /** Envia os bytes direto ao armazenamento, pela URL assinada que a API devolveu no registro. */
  private enviar(
    registro: AnexoParaEnvioDto,
    arquivo: File,
    aoAndar: ProgressoDoEnvio,
  ): Promise<ResultadoEnvio> {
    const { urlDeEnvio, tipoDeMidia, expiraEm } = registro;
    // O progresso só chega com evento do navegador; o PUT que cai antes dele já é envio.
    aoAndar('enviando', 0);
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
    envioPendente: EnvioPendente<PendenciaDoAnexo>,
    aoAndar: ProgressoDoEnvio,
  ): Promise<DesfechoDoAnexo> {
    aoAndar('confirmando', 100);
    const contexto = envioPendente.contexto(pendente);
    const confirmacao = await firstValueFrom(
      this.api.confirmarAnexo(pedidoId, pendente.anexoId, pendente.etag, contexto),
    );
    envioPendente.concluir(confirmacao);
    return isApiOk(confirmacao) ? { ok: true } : this.recusa(confirmacao.problem);
  }

  /** Cada pedido e arquivo conservam o próprio envio entre as tentativas. */
  private pendenciaDe(pedidoId: string, arquivo: File): EnvioPendente<PendenciaDoAnexo> {
    const pedidos = this.pendencias.get(arquivo) ?? new Map();
    const envio = pedidos.get(pedidoId) ?? new EnvioPendente<PendenciaDoAnexo>();
    pedidos.set(pedidoId, envio);
    this.pendencias.set(arquivo, pedidos);
    return envio;
  }

  private recusa(problema: ProblemDetails): DesfechoDoAnexo {
    return { ok: false, problema };
  }
}
