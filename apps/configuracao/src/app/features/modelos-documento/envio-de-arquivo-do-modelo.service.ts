import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  falhaDoArmazenamento,
  type ProgressoDoEnvio,
  type ApiResult,
  ProblemI18nService,
  SignedUploadClient,
  enviarAoStorage,
  exigirEtagDoEnvio,
} from '@uniplus/shared-core/http';
import {
  ModelosDocumentoApi,
  type ArquivoDoModeloDto,
  type InicioDoEnvioDeArquivoDto,
} from '@uniplus/shared-data/configuracao';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { textoDaFalha as traduzirFalha, type FalhaDoEnvio } from '../../shared/escrita';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';
import { FORMATOS_DO_MODELO, type FormatoDoModelo } from './regras-do-modelo-de-documento';

export type DesfechoDoEnvioDoModelo =
  | { readonly ok: true; readonly arquivo: ArquivoDoModeloDto }
  | ({ readonly ok: false } & FalhaDoEnvio);

/** O registro ficou sem desfecho: o arquivo pode ou não ter sido registrado na API. */
type RegistroDoArquivo = { readonly fase: 'registro' };

/** A confirmação ficou sem desfecho: o arquivo e o ETag já estão gravados no armazenamento. */
type ConfirmacaoDoArquivo = {
  readonly fase: 'confirmacao';
  readonly arquivoId: string;
  readonly etag: string;
};

/** O que ficou sem desfecho na tentativa de enviar o arquivo ao modelo. */
type PendenciaDoArquivo = RegistroDoArquivo | ConfirmacaoDoArquivo;

export function formatoDoArquivo(arquivo: File): FormatoDoModelo | null {
  const ponto = arquivo.name.lastIndexOf('.');
  const extensao = ponto >= 0 ? arquivo.name.slice(ponto + 1).toUpperCase() : '';
  return FORMATOS_DO_MODELO.find((formato) => formato === extensao) ?? null;
}

/** Uma nova tentativa depende do mesmo objeto File para reconhecer a escolha anterior. */
@Injectable({ providedIn: 'root' })
export class EnvioDeArquivoDoModeloService {
  private readonly pendencias = new WeakMap<File, Map<string, EnvioPendente<PendenciaDoArquivo>>>();
  private readonly api = inject(ModelosDocumentoApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);

  async enviar(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
  ): Promise<DesfechoDoEnvioDoModelo> {
    const envioPendente = this.pendenciaDe(id, arquivo);
    const pendente = envioPendente.abrir(id);
    if (pendente?.fase === 'confirmacao') {
      progresso('confirmando', 100);
      return this.confirmar(id, pendente.arquivoId, pendente.etag, envioPendente);
    }
    return this.iniciar(id, arquivo, progresso, envioPendente);
  }

  private async iniciar(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
    envioPendente: EnvioPendente<PendenciaDoArquivo>,
  ): Promise<DesfechoDoEnvioDoModelo> {
    const inicio = await this.registrar(id, arquivo, progresso, envioPendente);
    if (!inicio.ok) return { ok: false, problema: inicio.problem };
    const envio = exigirEtagDoEnvio(
      await this.enviarAoArmazenamento(inicio.data, arquivo, progresso),
    );
    if (!envio.ok) return falhaDoArmazenamento(envio, this.problemas);
    progresso('confirmando', 100);
    return this.confirmar(id, inicio.data.id, envio.etag, envioPendente);
  }

  /**
   * Registra o arquivo na API sob a chave pendente da escolha ou uma de reserva: sem desfecho, a
   * chave fica guardada, e a retentativa recebe o mesmo registro em vez de um segundo.
   */
  private async registrar(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
    envioPendente: EnvioPendente<PendenciaDoArquivo>,
  ): Promise<ApiResult<InicioDoEnvioDeArquivoDto>> {
    progresso('registrando', 0);
    const dados = { formato: formatoDoArquivo(arquivo) ?? '', nomeArquivo: arquivo.name };
    const resultado = await firstValueFrom(
      this.api.iniciarEnvio(id, dados, envioPendente.contexto({ fase: 'registro' })),
    );
    envioPendente.concluir(resultado);
    return resultado;
  }

  /** Traduz a falha do envio e a avisa quando é do servidor; chamar só quando ela ainda vale. */
  textoDaFalha(falha: FalhaDoEnvio): string {
    return traduzirFalha(falha, this.problemas, this.notificacoes, { causas: true });
  }

  private async confirmar(
    id: string,
    arquivoId: string,
    etag: string,
    envioPendente: EnvioPendente<PendenciaDoArquivo>,
  ): Promise<DesfechoDoEnvioDoModelo> {
    const valores: ConfirmacaoDoArquivo = { fase: 'confirmacao', arquivoId, etag };
    const resultado = await firstValueFrom(this.confirmarNaApi(id, valores, envioPendente));
    envioPendente.concluir(resultado);
    return resultado.ok
      ? { ok: true as const, arquivo: resultado.data }
      : { ok: false, problema: resultado.problem };
  }

  private confirmarNaApi(
    id: string,
    valores: ConfirmacaoDoArquivo,
    envioPendente: EnvioPendente<PendenciaDoArquivo>,
  ) {
    return this.api.confirmarArquivo(
      id,
      valores.arquivoId,
      valores.etag,
      envioPendente.contexto(valores),
    );
  }

  private enviarAoArmazenamento(
    inicio: InicioDoEnvioDeArquivoDto,
    arquivo: File,
    progresso: ProgressoDoEnvio,
  ) {
    const destino = {
      urlUpload: inicio.urlEnvio,
      contentTypeExigido: inicio.tipoDeMidia,
      expiraEm: inicio.expiraEm,
    };
    return enviarAoStorage(this.armazenamento, destino, arquivo, (percentual) =>
      progresso('enviando', percentual),
    );
  }

  /** Cada modelo e arquivo conservam o próprio envio entre as tentativas. */
  private pendenciaDe(id: string, arquivo: File): EnvioPendente<PendenciaDoArquivo> {
    const modelos = this.pendencias.get(arquivo) ?? new Map();
    const envio = modelos.get(id) ?? new EnvioPendente<PendenciaDoArquivo>();
    modelos.set(id, envio);
    this.pendencias.set(arquivo, modelos);
    return envio;
  }
}
