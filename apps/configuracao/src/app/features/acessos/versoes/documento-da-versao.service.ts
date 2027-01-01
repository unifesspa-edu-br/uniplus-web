import { SituacaoDoAnexo } from '@uniplus/shared-data/autorizacao';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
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
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
  type VersaoPendenteDto,
} from '@uniplus/shared-data/autorizacao';
import { textoDaFalha as traduzirFalha, type FalhaDoEnvio } from '../../../shared/escrita';
import { EnvioPendente } from '../../../shared/escrita/envio-pendente';

export type DesfechoDoDocumento = { readonly ok: true } | ({ readonly ok: false } & FalhaDoEnvio);

/** O registro ficou sem desfecho: a API pode ou não ter reservado o envio do documento. */
type RegistroDoDocumento = { readonly fase: 'registro' };

const SEM_DOCUMENTO_A_ENVIAR = 'A versão não aguarda um documento.';

/**
 * O documento instituidor da versão: a API registra o documento e devolve a URL assinada, o
 * navegador envia o PDF direto ao armazenamento e a API recebe o ETag para mandá-lo à verificação.
 *
 * Uma nova tentativa depende do mesmo objeto File para reconhecer a escolha anterior: o registro
 * sem desfecho se repete com a mesma identificação, e o sucesso ou a recusa 4xx trocam a chave.
 */
@Injectable({ providedIn: 'root' })
export class DocumentoDaVersaoService {
  private readonly pendencias = new WeakMap<
    File,
    Map<string, EnvioPendente<RegistroDoDocumento>>
  >();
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
    // O perfil e a versão formam o alvo do envio; o mesmo objeto File repete o alvo e a chave.
    const envioPendente = this.pendenciaDe(perfilId, versao.versaoId, arquivo);
    aoAndar('registrando', 0);
    const registro = await this.novoEnvio(perfilId, versao, arquivo, envioPendente);
    if (registro === null) return { ok: false, mensagem: SEM_DOCUMENTO_A_ENVIAR };
    envioPendente.concluir(registro);
    if (!isApiOk(registro)) return this.recusa(registro.problem);
    return this.enviar(registro.data, arquivo, aoAndar);
  }

  /** Abre o documento verificado numa aba nova, pedindo a URL assinada no clique. */
  async abrir(perfilId: string, versaoId: string, aindaVale: () => boolean) {
    return abrirAcessoComRecusa(
      () => firstValueFrom(this.api.lerDocumento(perfilId, versaoId)),
      aindaVale,
      (problema) => this.textoDaFalha({ problema }),
    );
  }

  /** Traduz a falha do envio e a avisa quando é do servidor; chamar só quando ela ainda vale. */
  textoDaFalha(falha: FalhaDoEnvio): string {
    return traduzirFalha(falha, this.problemas, this.notificacoes);
  }

  /**
   * Registra o documento na API, sob a chave pendente do arquivo ou uma de reserva: sem desfecho, a
   * chave fica guardada, e a nova tentativa recebe o mesmo registro em vez de um segundo.
   */
  private async novoEnvio(
    perfilId: string,
    versao: VersaoPendenteDto,
    arquivo: File,
    envioPendente: EnvioPendente<RegistroDoDocumento>,
  ): Promise<ApiResult<EnvioDoDocumentoDto> | null> {
    const codigo = versao.situacaoDoDocumento.codigo;
    if (codigo !== SituacaoDoAnexo.RECUSADO && codigo !== SituacaoDoAnexo.AGUARDANDO_ENVIO) {
      return null;
    }
    const contexto = envioPendente.contexto({ fase: 'registro' });
    return codigo === SituacaoDoAnexo.RECUSADO
      ? firstValueFrom(this.api.novoDocumento(perfilId, versao.versaoId, arquivo.size, contexto))
      : firstValueFrom(this.api.reemitirEnvio(perfilId, versao.versaoId, contexto));
  }

  /** Cada versão e arquivo conservam o próprio envio entre as tentativas. */
  private pendenciaDe(
    perfilId: string,
    versaoId: string,
    arquivo: File,
  ): EnvioPendente<RegistroDoDocumento> {
    const alvo = `${perfilId}/${versaoId}`;
    const versoes = this.pendencias.get(arquivo) ?? new Map();
    const envio = versoes.get(alvo) ?? new EnvioPendente<RegistroDoDocumento>();
    versoes.set(alvo, envio);
    this.pendencias.set(arquivo, versoes);
    envio.abrir(alvo);
    return envio;
  }

  private recusa(problema: ProblemDetails): DesfechoDoDocumento {
    return { ok: false, problema };
  }
}
