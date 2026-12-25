import { firstValueFrom } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  enviarAoStorage,
  exigirEtagDoEnvio,
  falhaDoArmazenamento,
  isApiOk,
  type ProblemI18nService,
  type RecusaDoComando,
  type SignedUploadClient,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, idempotencyKey } from '@uniplus/shared-core/idempotency';
import type { LocalDaPortaria, PortariasApi } from '@uniplus/shared-data/selecao';

export interface TermoEnviado {
  readonly id: string;
  readonly etag: string;
}

export type DesfechoDoTermo =
  | { readonly termo: TermoEnviado }
  | { readonly recusa: RecusaDoComando }
  | { readonly falha: string };

export interface DependenciasDoTermo {
  readonly api: PortariasApi;
  readonly armazenamento: SignedUploadClient;
  readonly problemas: ProblemI18nService;
}

function registrar(api: PortariasApi, portaria: LocalDaPortaria, tamanhoBytes: number) {
  const contexto = comRecusaDePermissaoTratadaNaChamada();
  contexto.set(IDEMPOTENCY_KEY_TOKEN, idempotencyKey.create());
  return firstValueFrom(api.iniciarTermo(portaria, tamanhoBytes, contexto));
}

/**
 * Pede o endereço à API e envia o PDF direto ao armazenamento. A inclusão da pessoa é quem liga o
 * arquivo enviado a ela.
 */
export async function enviarTermo(
  { api, armazenamento, problemas }: DependenciasDoTermo,
  portaria: LocalDaPortaria,
  arquivo: File,
): Promise<DesfechoDoTermo> {
  const registro = await registrar(api, portaria, arquivo.size);
  if (!isApiOk(registro)) return { recusa: { problema: registro.problem, incerta: false } };
  const { url, expiraEm, termoId } = registro.data;
  const destino = { urlUpload: url, contentTypeExigido: 'application/pdf', expiraEm };
  const envio = exigirEtagDoEnvio(
    await enviarAoStorage(armazenamento, destino, arquivo, () => undefined),
  );
  if (!envio.ok) return { falha: falhaDoArmazenamento(envio, problemas).mensagem };
  return { termo: { id: termoId, etag: envio.etag } };
}
