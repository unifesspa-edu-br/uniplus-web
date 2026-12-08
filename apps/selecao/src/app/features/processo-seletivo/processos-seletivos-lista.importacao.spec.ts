import { afterEach, describe, expect, it } from 'vitest';
import { CenarioDaListaDeProcessos, concedidas } from './processos-seletivos-lista.page.testing';

describe('importação na lista de processos', () => {
  afterEach(() => concedidas.set(['selecao:processos:configurar']));

  it('oferece a importação com permissão e sem rascunhos', async () => {
    const cenario = CenarioDaListaDeProcessos.preparar();
    await cenario.responderLista([]);
    expect(cenario.tela().querySelector('sel-importacao-de-documento')?.textContent).toContain(
      'Importar documento',
    );
    cenario.controller.verify();
  });

  it('não oferece a importação sem permissão', async () => {
    const cenario = CenarioDaListaDeProcessos.preparar();
    concedidas.set([]);
    await cenario.responderLista([]);
    expect(cenario.tela().querySelector('sel-importacao-de-documento')).toBeNull();
    cenario.controller.verify();
  });
});
