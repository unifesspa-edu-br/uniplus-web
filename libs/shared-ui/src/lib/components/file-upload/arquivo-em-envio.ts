import type { RecusaDoCampo } from '../recusa-do-campo/recusa-do-campo';

/** Onde o envio de um arquivo está: o componente só exibe, quem envia informa. */
export type FaseDoArquivo =
  | 'iniciando'
  | 'enviando'
  | 'confirmando'
  | 'verificando'
  | 'confirmadoComAviso'
  | 'confirmadoNovo'
  | 'encerrado'
  | 'confirmado'
  | 'erro';

/** Um arquivo da lista, como o consumidor o reporta. */
export interface ArquivoEmEnvio {
  readonly id: string;
  readonly nome: string;
  readonly tamanhoBytes?: number;
  readonly fase: FaseDoArquivo;
  /** Percentual de 0 a 100. */
  readonly progresso: number;
  /** Texto da falha, exibido quando a fase é `erro`, ou a informação de verificação ou encerramento. */
  readonly mensagem?: string | null;
  /** `false` quando repetir não adianta; o padrão é oferecer a nova tentativa. */
  readonly podeTentarDeNovo?: boolean;
  /** `false` quando o arquivo não pode mais sair da lista; o padrão é permitir. */
  readonly podeRetirar?: boolean;
  /** Descreve o arquivo no lugar do tamanho, quando quem envia sabe mais do que ele (formato, data do envio). */
  readonly detalhe?: string;
  readonly recusa?: RecusaDoCampo;
}

const PASSO_ANUNCIADO = 25;

const TEXTO_DA_FASE: Record<FaseDoArquivo, (arquivo: ArquivoEmEnvio) => string> = {
  iniciando: () => 'Preparando o envio',
  enviando: (arquivo) => `Enviando: ${arquivo.progresso}%`,
  confirmando: () => 'Validando o arquivo',
  verificando: (arquivo) => arquivo.mensagem || 'Arquivo em verificação',
  confirmadoComAviso: (arquivo) => arquivo.mensagem || '',
  confirmadoNovo: (arquivo) => arquivo.mensagem || '',
  encerrado: (arquivo) => arquivo.mensagem || 'Arquivo encerrado',
  confirmado: () => 'Envio concluído',
  erro: () => 'O envio não foi concluído',
};

export function textoDaFase(arquivo: ArquivoEmEnvio): string {
  return TEXTO_DA_FASE[arquivo.fase](arquivo);
}

/**
 * O leitor de tela recebe o andamento em passos: anunciar cada percentual interromperia
 * quem lê a página a cada fração de segundo.
 */
export function anuncioDaFase(arquivo: ArquivoEmEnvio): string {
  if (arquivo.fase !== 'enviando') return `${arquivo.nome}: ${textoDaFase(arquivo)}`;
  const passo = Math.floor(arquivo.progresso / PASSO_ANUNCIADO) * PASSO_ANUNCIADO;
  return `${arquivo.nome}: enviando, ${passo}%`;
}

export function podeBaixar(fase: FaseDoArquivo): boolean {
  return fase === 'confirmado' || fase === 'confirmadoComAviso' || fase === 'confirmadoNovo';
}

export function mostraProgresso(fase: FaseDoArquivo): boolean {
  return fase !== 'encerrado' && fase !== 'confirmadoComAviso' && fase !== 'confirmadoNovo';
}
