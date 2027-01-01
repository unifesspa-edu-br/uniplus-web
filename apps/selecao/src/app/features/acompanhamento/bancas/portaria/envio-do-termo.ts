import {
  enviarAoStorage,
  exigirEtagDoEnvio,
  falhaDoArmazenamento,
  type ProblemI18nService,
  type SignedUploadClient,
} from '@uniplus/shared-core/http';
import type {
  EnvioDoTermoDto,
  LocalDaPortaria,
  PortariasApi,
  TermoEnviadoDaPessoa,
} from '@uniplus/shared-data/selecao';

export type TermoEnviado = TermoEnviadoDaPessoa;

export type DesfechoDoTermo = { readonly termo: TermoEnviado } | { readonly falha: string };

export interface DependenciasDoTermo {
  readonly api: PortariasApi;
  readonly armazenamento: SignedUploadClient;
  readonly problemas: ProblemI18nService;
}

export interface RegistroDoTermo {
  readonly portaria: LocalDaPortaria;
  readonly arquivo: File;
}

/**
 * Envia o PDF ao armazenamento, no endereço que a API devolveu ao registrar o termo. O envio não
 * é interrompido enquanto houver progresso.
 */
export async function enviarAoArmazenamentoDoTermo(
  { armazenamento, problemas }: Omit<DependenciasDoTermo, 'api'>,
  arquivo: File,
  { url, expiraEm, termoId }: EnvioDoTermoDto,
): Promise<DesfechoDoTermo> {
  const destino = { urlUpload: url, contentTypeExigido: 'application/pdf', expiraEm };
  const envio = exigirEtagDoEnvio(
    await enviarAoStorage(armazenamento, destino, arquivo, () => undefined),
  );
  if (!envio.ok) return { falha: falhaDoArmazenamento(envio, problemas).mensagem };
  return { termo: { id: termoId, eTag: envio.etag } };
}
