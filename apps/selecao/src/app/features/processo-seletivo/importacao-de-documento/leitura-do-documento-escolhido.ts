type LeituraDoDocumento = { ok: true; texto: string } | { ok: false; mensagem: string };

export async function lerDocumentoEscolhido(arquivo: File): Promise<LeituraDoDocumento> {
  if (arquivo.size > 2 * 1024 * 1024)
    return { ok: false, mensagem: 'O arquivo é muito grande. Escolha um arquivo de até 2 MB.' };
  let bytes: ArrayBuffer;
  try {
    bytes = await lerBytes(arquivo);
  } catch {
    return { ok: false, mensagem: 'Não foi possível ler o arquivo. Escolha o arquivo de novo.' };
  }
  return decodificarDocumento(bytes);
}

function lerBytes(arquivo: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () =>
      leitor.result instanceof ArrayBuffer ? resolve(leitor.result) : reject();
    leitor.onerror = () => reject();
    leitor.onabort = () => reject();
    leitor.readAsArrayBuffer(arquivo);
  });
}

function decodificarDocumento(bytes: ArrayBuffer): LeituraDoDocumento {
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, mensagem: 'O arquivo não está gravado em UTF-8. Nada foi enviado.' };
  }
  try {
    JSON.parse(texto);
    return { ok: true, texto };
  } catch {
    return { ok: false, mensagem: 'O arquivo não é um documento JSON válido. Nada foi enviado.' };
  }
}
