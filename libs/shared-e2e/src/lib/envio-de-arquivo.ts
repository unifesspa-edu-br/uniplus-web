/** PDF mínimo válido: a API confere a assinatura `%PDF-` do conteúdo. */
export const PDF_MINIMO = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\n' +
    'trailer<</Root 1 0 R>>\n%%EOF\n',
  'utf-8',
);

export class ErroEnvioArquivo extends Error {
  constructor(
    readonly status: number | null,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/**
 * Envia os bytes direto ao armazenamento pela URL assinada, com o content type que entrou na
 * assinatura, e devolve o ETag que a API pede na confirmação.
 */
export async function enviarPelaUrlAssinada(
  urlUpload: string,
  contentType: string,
  bytes: Buffer<ArrayBuffer>,
): Promise<string> {
  const subida = await fetch(urlUpload, {
    method: 'PUT',
    redirect: 'manual',
    headers: { 'content-type': contentType },
    body: bytes,
  });
  if (!subida.ok) throw await erroDoEnvio(subida);
  return etagDaResposta(subida);
}

function etagDaResposta(subida: Response): string {
  return exigirEtag(
    subida.headers.get('etag'),
    () => new ErroEnvioArquivo(null, 'Envio ao armazenamento: cabeçalho ETag ausente.'),
  );
}

async function erroDoEnvio(resposta: Response): Promise<Error> {
  const detalhe = (await resposta.text()).slice(0, 300);
  return new ErroEnvioArquivo(
    resposta.status,
    `Envio ao armazenamento: ${resposta.status} ${detalhe}`,
  );
}

export function exigirEtag(etag: string | null | undefined, erro: () => Error): string {
  if (!etag) throw erro();
  return etag;
}
