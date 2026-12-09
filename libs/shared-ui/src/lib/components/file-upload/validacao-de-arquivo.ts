const BYTES_POR_MB = 1024 * 1024;

export type ResultadoDaValidacao = { ok: true } | { ok: false; reason: string };

/** O que o componente aceita de um arquivo escolhido. */
export interface RegrasDoArquivo {
  readonly tamanhoMaximoMb: number;
  /** Extensões aceitas, separadas por vírgula, como no atributo `accept` (`.pdf,.png`). */
  readonly extensoesAceitas: string;
  readonly tiposMimeAceitos: readonly string[];
  /** A extensão decide e o tipo MIME não é consultado. */
  readonly soPelaExtensao: boolean;
}

/**
 * Validação do lado do cliente: UX e anti-engano. A fronteira real de segurança (magic bytes,
 * antivírus) é do servidor — ver ADR-012 (quarentena, ClamAV, bucket definitivo).
 */
export function validarArquivo(file: File, regras: RegrasDoArquivo): ResultadoDaValidacao {
  if (file.size === 0) {
    return { ok: false, reason: 'O arquivo está vazio.' };
  }
  if (file.size > regras.tamanhoMaximoMb * BYTES_POR_MB) {
    return { ok: false, reason: `Arquivo excede o tamanho máximo de ${regras.tamanhoMaximoMb}MB.` };
  }
  if (!tipoMimeAceito(file, regras) || !extensaoAceita(file, regras)) {
    return { ok: false, reason: montaMensagemDeFormatoNaoAceito(regras.extensoesAceitas) };
  }
  return { ok: true };
}

function tipoMimeAceito(file: File, regras: RegrasDoArquivo): boolean {
  if (regras.soPelaExtensao) return true;
  const tipo = file.type.toLowerCase();
  return regras.tiposMimeAceitos.some((aceito) => aceito.toLowerCase() === tipo);
}

function extensaoAceita(file: File, regras: RegrasDoArquivo): boolean {
  const ponto = file.name.lastIndexOf('.');
  if (ponto < 0) return false;
  const extensao = file.name.slice(ponto).toLowerCase();
  return separarExtensoes(regras.extensoesAceitas).some(
    (aceita) => aceita.toLowerCase() === extensao,
  );
}

function separarExtensoes(extensoesAceitas: string): string[] {
  return extensoesAceitas
    .split(',')
    .map((extensao) => extensao.trim())
    .filter(Boolean);
}

function formatosDasExtensoes(extensoesAceitas: string): string[] {
  return separarExtensoes(extensoesAceitas)
    .map((extensao) => extensao.replace(/^\./, '').toUpperCase())
    .filter(Boolean);
}

export function rotuloDosFormatos(extensoesAceitas: string): string {
  return new Intl.ListFormat('pt-BR', { type: 'disjunction' }).format(
    formatosDasExtensoes(extensoesAceitas),
  );
}

function montaMensagemDeFormatoNaoAceito(extensoesAceitas: string): string {
  const formatos = formatosDasExtensoes(extensoesAceitas);
  const mensagem = 'Este arquivo não está em um formato aceito.';
  if (formatos.length === 0) return mensagem;
  const lista = rotuloDosFormatos(extensoesAceitas);
  if (formatos.length === 1) return `${mensagem} Envie um arquivo em ${lista}.`;
  return `${mensagem} Envie um arquivo em ${lista}, ou converta o arquivo atual para um desses formatos.`;
}
