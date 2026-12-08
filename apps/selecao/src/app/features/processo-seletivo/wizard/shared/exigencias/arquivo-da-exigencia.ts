import type { ExigenciaDeDocumento } from '../../processo-seletivo.models';

/** Representação para exibição quando o catálogo não declara formatos. */
const QUALQUER_FORMATO = { tipo: 'qualquer' } as const;

export interface RestricaoDeArquivo {
  readonly formatosAceitos?: readonly string[] | null;
  readonly tamanhoMaximoBytes?: number | null;
}

type LimitesDoArquivo = Pick<
  ExigenciaDeDocumento,
  'formatosPermitidos' | 'tamanhoMaximoBytes' | 'formatosHerdados' | 'tamanhoHerdado'
>;

/** Os formatos e o teto que a exigência herda da restrição do cadastro do tipo de documento. */
export function limitesDoArquivo(restricao?: RestricaoDeArquivo): LimitesDoArquivo {
  const tokens = restricao?.formatosAceitos ?? [];
  return {
    formatosPermitidos:
      tokens.length > 0
        ? { tipo: 'lista', itens: tokens.map((formato) => ({ formato, tamanhoMaximoBytes: null })) }
        : QUALQUER_FORMATO,
    tamanhoMaximoBytes: restricao?.tamanhoMaximoBytes ?? null,
    formatosHerdados: true,
    tamanhoHerdado: true,
  };
}
