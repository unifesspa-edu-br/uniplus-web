// @vitest-environment node
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EVENTO_CODIGO_INICIAL_EXECUTADO,
  EVENTO_FALHA_NA_ABERTURA,
} from './abertura-do-aplicativo';

const AVISO = `
  <main id="aviso-de-abertura" class="container container--narrow"
        style="display: var(--exibicao-do-aviso-de-abertura, block)">
    <h1 id="titulo-do-aviso-de-abertura" class="u-h2">Não foi possível abrir o sistema</h1>
    <p id="texto-do-aviso-de-abertura">Verifique sua conexão com a internet e recarregue a página.</p>
    <form id="recarregar-a-pagina">
      <button type="submit" class="btn">Recarregar</button>
    </form>
  </main>
`;

interface JanelaFalsa extends EventTarget {
  readonly location: { readonly reload: ReturnType<typeof vi.fn> };
}

interface JanelaJsdom {
  readonly document: Document;
  readonly Event: typeof Event;
  readonly EventTarget: typeof EventTarget;
}

const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
  readonly JSDOM: new (html: string) => { readonly window: JanelaJsdom };
};
const janelaJsdom = new JSDOM('').window;

interface Cenario {
  readonly documento: Document;
  readonly janela: JanelaFalsa;
}

function elementoDoCenario<T extends Element>(documento: Document, seletor: string): T {
  const elemento = documento.querySelector<T>(seletor);
  if (elemento === null) throw new Error(`O cenário precisa de ${seletor}.`);
  return elemento;
}

function montarCenario(corpo: string = AVISO): Cenario {
  const documento = janelaJsdom.document.implementation.createHTMLDocument('abertura');
  documento.body.innerHTML = corpo;
  const janela = Object.assign(new janelaJsdom.EventTarget(), {
    location: { reload: vi.fn() },
  }) as JanelaFalsa;
  vi.stubGlobal('document', documento);
  vi.stubGlobal('window', janela);
  return { documento, janela };
}

async function executarScript(): Promise<void> {
  vi.resetModules();
  await vi.importActual('./acompanhar-abertura.js');
}

function exibicaoDoAviso(documento: Document): string {
  return documento.documentElement.style.getPropertyValue('--exibicao-do-aviso-de-abertura');
}

describe('acompanhar-abertura.js', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('esconde o aviso assim que executa', async () => {
    const { documento } = montarCenario();

    await executarScript();

    expect(exibicaoDoAviso(documento)).toBe('none');
  });

  it('mostra o aviso no load e leva o foco ao botão quando o código inicial não executou', async () => {
    const { documento, janela } = montarCenario();
    const botao = elementoDoCenario<HTMLButtonElement>(documento, 'button');
    const focar = vi.spyOn(botao, 'focus');

    await executarScript();
    janela.dispatchEvent(new janelaJsdom.Event('load'));

    expect(exibicaoDoAviso(documento)).toBe('');
    expect(focar).toHaveBeenCalledTimes(1);
  });

  it('não mostra o aviso no load quando o código inicial executou', async () => {
    const { documento, janela } = montarCenario();
    const botao = elementoDoCenario<HTMLButtonElement>(documento, 'button');
    const focar = vi.spyOn(botao, 'focus');

    await executarScript();
    documento.dispatchEvent(new janelaJsdom.Event(EVENTO_CODIGO_INICIAL_EXECUTADO));
    janela.dispatchEvent(new janelaJsdom.Event('load'));

    expect(exibicaoDoAviso(documento)).toBe('none');
    expect(focar).not.toHaveBeenCalled();
  });

  it('mostra o aviso ao receber o evento de falha na abertura', async () => {
    const { documento } = montarCenario();
    const botao = elementoDoCenario<HTMLButtonElement>(documento, 'button');
    const focar = vi.spyOn(botao, 'focus');

    await executarScript();
    documento.dispatchEvent(new janelaJsdom.Event(EVENTO_FALHA_NA_ABERTURA));

    expect(exibicaoDoAviso(documento)).toBe('');
    expect(focar).toHaveBeenCalledTimes(1);
  });

  it('recarrega a página uma vez ao enviar o formulário do aviso', async () => {
    const { documento, janela } = montarCenario();
    const formulario = elementoDoCenario<HTMLFormElement>(documento, '#recarregar-a-pagina');

    await executarScript();
    const envio = new janelaJsdom.Event('submit', { bubbles: true, cancelable: true });
    formulario.dispatchEvent(envio);

    expect(envio.defaultPrevented).toBe(true);
    expect(janela.location.reload).toHaveBeenCalledTimes(1);
  });

  it('não interfere no envio de outro formulário', async () => {
    const { documento, janela } = montarCenario(
      `${AVISO}<form id="outro"><button type="submit">Outro</button></form>`,
    );
    const outro = elementoDoCenario<HTMLFormElement>(documento, '#outro');

    await executarScript();
    const envio = new janelaJsdom.Event('submit', { bubbles: true, cancelable: true });
    outro.dispatchEvent(envio);

    expect(envio.defaultPrevented).toBe(false);
    expect(janela.location.reload).not.toHaveBeenCalled();
  });

  it('não lança erro quando o aviso não está na página', async () => {
    const { documento, janela } = montarCenario('');

    await executarScript();

    expect(() => {
      documento.dispatchEvent(new janelaJsdom.Event(EVENTO_FALHA_NA_ABERTURA));
      janela.dispatchEvent(new janelaJsdom.Event('load'));
    }).not.toThrow();
    expect(janela.location.reload).not.toHaveBeenCalled();
  });
});
