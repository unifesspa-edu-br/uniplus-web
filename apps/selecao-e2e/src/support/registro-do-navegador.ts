import type { ConsoleMessage, JSHandle, Page } from '@playwright/test';

export const ARGUMENTO_NAO_LIDO = 'argumento não lido';

/**
 * Guarda o que a página escreve no console, com os argumentos, e os erros não tratados. O endereço
 * e o armazenamento do navegador entram quando o teste pede.
 */
export class RegistroDoNavegador {
  readonly linhas: string[] = [];
  private readonly leituras: Promise<void>[] = [];

  constructor(private readonly page: Page) {
    page.on('console', (mensagem) => this.leituras.push(this.guardarMensagem(mensagem)));
    page.on('pageerror', (erro) => this.linhas.push(`${erro.message}\n${erro.stack ?? ''}`));
  }

  async guardarEnderecoEArmazenamento(): Promise<void> {
    const armazenamento = await this.page.evaluate(() =>
      JSON.stringify({ local: { ...localStorage }, sessao: { ...sessionStorage } }),
    );
    this.linhas.push(decodeURIComponent(this.page.url()), armazenamento);
  }

  /** Os valores que aparecem em alguma linha; o CPF vale com ou sem pontuação. */
  async citados(valores: readonly string[]): Promise<string[]> {
    await Promise.all(this.leituras);
    const linhas = this.linhas.map(semPontuacaoEntreDigitos);
    return valores.filter((valor) =>
      linhas.some((linha) => linha.includes(semPontuacaoEntreDigitos(valor))),
    );
  }

  private async guardarMensagem(mensagem: ConsoleMessage): Promise<void> {
    this.linhas.push(mensagem.text(), mensagem.location().url);
    const argumentos = await Promise.all(mensagem.args().map(lerArgumento));
    this.linhas.push(...argumentos);
  }
}

function semPontuacaoEntreDigitos(texto: string): string {
  return texto.replace(/(?<=\d)[.-](?=\d)/g, '').toLocaleLowerCase('pt-BR');
}

function lerArgumento(argumento: JSHandle): Promise<string> {
  return argumento.evaluate(emTexto).catch((erro: unknown) => `${ARGUMENTO_NAO_LIDO}: ${erro}`);
}

/** Roda dentro da página: a mensagem e a pilha de um erro não saem numa conversão comum. */
function emTexto(valor: unknown): string {
  const vistos = new WeakSet<object>();
  const abrir = (_chave: string, item: unknown): unknown => {
    if (typeof item !== 'object' || item === null) return item;
    if (vistos.has(item)) return '[repetido]';
    vistos.add(item);
    if (item instanceof Element) return item.outerHTML;
    if (!(item instanceof Error)) return item;
    return { ...item, mensagem: item.message, pilha: item.stack, causa: item.cause };
  };
  return JSON.stringify(valor, abrir) ?? String(valor);
}
