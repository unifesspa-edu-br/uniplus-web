import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { comValores } from './dados-candidato.fixtures';
import { compilarPaginaUmaVez, montarPagina, type Pagina } from './dados-candidato.testing';

describe('Descrição do valor do dado', () => {
  beforeAll(compilarPaginaUmaVez);
  let pagina: Pagina;
  afterEach(() => {
    pagina.atenderApoios();
    pagina.atenderPendencias();
    pagina.http.verify();
  });

  it('associa o aviso e acrescenta ou retira o erro da descrição', async () => {
    const dado = comValores();
    pagina = await montarPagina([dado]);
    await pagina.abrirEdicao(dado);
    await pagina.acionar(pagina.elemento('#cfg-dado-valor-PRETA-editar'));
    const seletor = '#cfg-dado-valor-PRETA-form [formcontrolname="descricao"]';
    const campo = pagina.elemento(seletor);
    expect(campo).not.toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-dado-valor-PRETA-aviso');
    pagina.digitar(seletor, '   ');
    pagina.submeter('#cfg-dado-valor-PRETA-form');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-dado-valor-PRETA-aviso cfg-dado-valor-PRETA-descricao-erro',
    );
    pagina.digitar(seletor, 'Preta');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-dado-valor-PRETA-aviso');
  });
});
