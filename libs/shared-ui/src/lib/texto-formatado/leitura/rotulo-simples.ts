import { criarLeitor } from './leitor-de-markdown';

export function rotuloSimples(fonte: string): string {
  const trechos = criarLeitor().parseInline(fonte, {})[0]?.children ?? [];
  return trechos.map((trecho) => trecho.content).join('');
}

export function temFormatacaoInline(fonte: string): boolean {
  const trechos = criarLeitor().parseInline(fonte, {})[0]?.children ?? [];
  return trechos.some((trecho) => ['em_open', 'strong_open', 'code_inline'].includes(trecho.type));
}
