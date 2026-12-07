import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { idempotencyKey, withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  tituloDaFalha,
  falhaDoArmazenamento,
  type ProgressoDoEnvio,
  ProblemI18nService,
  textoDaRecusaOuTitulo,
  SignedUploadClient,
  enviarAoStorage,
  exigirEtagDoEnvio,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  ModelosDocumentoApi,
  type ArquivoDoModeloDto,
  type InicioDoEnvioDeArquivoDto,
} from '@uniplus/shared-data/configuracao';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { EnvioPendente } from '../../shared/escrita/envio-pendente';
import { FORMATOS_DO_MODELO, type FormatoDoModelo } from './regras-do-modelo-de-documento';

export type DesfechoDoEnvioDoModelo =
  | { readonly ok: true; readonly arquivo: ArquivoDoModeloDto }
  | { readonly ok: false; readonly mensagem: string };
type ArquivoPendente = { arquivoId: string; etag: string };

export function formatoDoArquivo(arquivo: File): FormatoDoModelo | null {
  const ponto = arquivo.name.lastIndexOf('.');
  const extensao = ponto >= 0 ? arquivo.name.slice(ponto + 1).toUpperCase() : '';
  return FORMATOS_DO_MODELO.find((formato) => formato === extensao) ?? null;
}

@Injectable({ providedIn: 'root' })
export class EnvioDeArquivoDoModeloService {
  private readonly confirmacaoPendente = new EnvioPendente<ArquivoPendente>();
  private readonly escolhas = new WeakMap<File, string>();
  private readonly api = inject(ModelosDocumentoApi);
  private readonly armazenamento = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  async enviar(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
  ): Promise<DesfechoDoEnvioDoModelo> {
    const pendente = this.confirmacaoPendente.abrir(this.alvoDaEscolha(id, arquivo));
    if (pendente !== null) {
      progresso('confirmando', 100);
      return this.confirmar(id, pendente);
    }
    return this.iniciar(id, arquivo, progresso);
  }

  private alvoDaEscolha(id: string, arquivo: File): string {
    const escolha = this.escolhas.get(arquivo) ?? idempotencyKey.create();
    this.escolhas.set(arquivo, escolha);
    return `${id}/${escolha}`;
  }

  private async iniciar(
    id: string,
    arquivo: File,
    progresso: ProgressoDoEnvio,
  ): Promise<DesfechoDoEnvioDoModelo> {
    progresso('registrando', 0);
    const inicio = await this.registrar(id, arquivo);
    if (!inicio.ok) return this.recusa(inicio.problem);
    const envio = exigirEtagDoEnvio(
      await this.enviarAoArmazenamento(inicio.data, arquivo, progresso),
    );
    if (!envio.ok) return falhaDoArmazenamento(envio, this.problemas);
    progresso('confirmando', 100);
    return this.confirmar(id, { arquivoId: inicio.data.id, etag: envio.etag });
  }

  private registrar(id: string, arquivo: File) {
    const dados = { formato: formatoDoArquivo(arquivo) ?? '', nomeArquivo: arquivo.name };
    return firstValueFrom(this.api.iniciarEnvio(id, dados, withIdempotencyKey()));
  }

  private recusa(problema: ProblemDetails): DesfechoDoEnvioDoModelo {
    const titulo = tituloDaFalha(problema, this.problemas, this.notificacoes);
    return { ok: false, mensagem: textoDaRecusaOuTitulo(problema, titulo) };
  }

  private async confirmar(id: string, valores: ArquivoPendente): Promise<DesfechoDoEnvioDoModelo> {
    const resultado = await firstValueFrom(this.confirmarNaApi(id, valores));
    this.confirmacaoPendente.concluir(resultado);
    return resultado.ok
      ? { ok: true as const, arquivo: resultado.data }
      : this.recusa(resultado.problem);
  }

  private confirmarNaApi(id: string, valores: ArquivoPendente) {
    return this.api.confirmarArquivo(
      id,
      valores.arquivoId,
      valores.etag,
      this.confirmacaoPendente.contexto(valores),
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
}
