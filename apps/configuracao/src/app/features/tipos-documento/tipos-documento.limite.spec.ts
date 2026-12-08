import { expect, it } from 'vitest';
import { montarPagina } from './tipos-documento.testing';

it('informa o limite de 20 MB na dica do campo', async () => {
  const pagina = await montarPagina([]);
  try {
    await pagina.abrirCadastro();
    expect(pagina.elemento('#cfg-tdoc-tamanho-dica').textContent).toContain('até 20 MB');
  } finally {
    pagina.encerrar();
  }
});
