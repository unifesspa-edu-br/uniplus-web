import type { TipoDeDestaque } from './destaques';

export type TrechoDoTexto =
  | { tipo: 'texto' | 'naoAceito'; texto: string }
  | { tipo: 'enfase' | 'enfaseForte'; trechos: TrechoDoTexto[] }
  | { tipo: 'link'; endereco: string; trechos: TrechoDoTexto[] }
  | { tipo: 'quebraDeLinha' };

export type AlinhamentoDeColuna = 'esquerda' | 'centro' | 'direita' | null;
export type BlocoDoTexto =
  | { tipo: 'titulo'; nivel: 1 | 2 | 3 | 4; trechos: TrechoDoTexto[] }
  | { tipo: 'paragrafo'; trechos: TrechoDoTexto[] }
  | { tipo: 'lista'; numerada: boolean; inicio: number; itens: BlocoDoTexto[][] }
  | {
      tipo: 'tabela';
      cabecalho: TrechoDoTexto[][];
      alinhamentos: AlinhamentoDeColuna[];
      linhas: TrechoDoTexto[][][];
    }
  | { tipo: 'destaque'; destaque: TipoDeDestaque; blocos: BlocoDoTexto[] }
  | { tipo: 'naoAceito'; texto: string };
