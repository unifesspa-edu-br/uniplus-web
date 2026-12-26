import { devolverOFocoDoMenu } from './devolver-o-foco-do-menu';

describe('devolverOFocoDoMenu', () => {
  let botao: HTMLButtonElement;
  let conteudo: HTMLElement;
  let gaveta: HTMLElement;
  let naGaveta: HTMLButtonElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="abriu">Abrir menu</button>
      <div id="gaveta"><button id="fechar">Fechar</button></div>
      <input id="campo" aria-label="Campo" />
      <main tabindex="-1"></main>`;
    botao = document.querySelector('#abriu') as HTMLButtonElement;
    gaveta = document.querySelector('#gaveta') as HTMLElement;
    naGaveta = document.querySelector('#fechar') as HTMLButtonElement;
    conteudo = document.querySelector('main') as HTMLElement;
  });

  afterEach(() => (document.body.innerHTML = ''));

  it('devolve o foco ao botão que abriu o menu', () => {
    naGaveta.focus();

    devolverOFocoDoMenu(botao, () => conteudo.focus(), gaveta);

    expect(document.activeElement).toBe(botao);
  });

  it.each([
    ['dentro da gaveta', () => naGaveta.focus()],
    ['no corpo da página', () => (document.activeElement as HTMLElement | null)?.blur()],
  ])('com o foco %s e o botão escondido, leva ao destino indicado', (_onde, deixarOFoco) => {
    deixarOFoco();
    // Escondido pelo CSS, o botão ignora o pedido de foco.
    vi.spyOn(botao, 'focus').mockImplementation(() => undefined);

    devolverOFocoDoMenu(botao, () => conteudo.focus(), gaveta);

    expect(document.activeElement).toBe(conteudo);
  });

  it('não tira o foco de onde a página o pôs', () => {
    const campo = document.querySelector('#campo') as HTMLInputElement;
    campo.focus();

    devolverOFocoDoMenu(botao, () => conteudo.focus(), gaveta);

    expect(document.activeElement).toBe(campo);
  });
});
