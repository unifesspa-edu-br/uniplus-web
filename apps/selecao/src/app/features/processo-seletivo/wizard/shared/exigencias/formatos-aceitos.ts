import type { FormatosAceitos } from '../../processo-seletivo.models';

const FORMATO_INVALIDO = 'Formato de arquivo inválido.';

export function lerFormatosAceitos(valor: unknown): FormatosAceitos {
  if (valor === 'QUALQUER') return { tipo: 'qualquer' };
  if (!Array.isArray(valor)) throw new Error('Formatos de arquivo inválidos.');
  return { tipo: 'lista', itens: valor.map(lerFormato) };
}

function lerFormato(valor: unknown): { formato: string; tamanhoMaximoBytes: number | null } {
  if (typeof valor === 'string') return { formato: valor, tamanhoMaximoBytes: null };
  if (typeof valor !== 'object' || valor === null || !('formato' in valor)) {
    throw new Error(FORMATO_INVALIDO);
  }
  const formato = codigoDoFormato(valor.formato);
  const tamanho = 'tamanhoMaximoBytesMax' in valor ? valor.tamanhoMaximoBytesMax : null;
  if (tamanho !== null && typeof tamanho !== 'number') {
    throw new Error(FORMATO_INVALIDO);
  }
  return { formato, tamanhoMaximoBytes: tamanho };
}

function codigoDoFormato(valor: unknown): string {
  if (typeof valor === 'string') return valor;
  if (
    typeof valor === 'object' &&
    valor !== null &&
    'codigo' in valor &&
    typeof valor.codigo === 'string'
  ) {
    return valor.codigo;
  }
  throw new Error(FORMATO_INVALIDO);
}

export function formatosParaEnvio(formatos: FormatosAceitos): unknown {
  if (formatos.tipo === 'qualquer') return 'QUALQUER';
  return formatos.itens.map(({ formato, tamanhoMaximoBytes }) => ({
    formato,
    tamanhoMaximoBytesMax: tamanhoMaximoBytes,
  }));
}
