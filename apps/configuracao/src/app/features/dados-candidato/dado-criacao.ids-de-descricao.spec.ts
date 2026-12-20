import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { compilarPaginaUmaVez, montarPagina, type Pagina } from './dados-candidato.testing';

describe('Descrição do código do dado', () => {
  beforeAll(compilarPaginaUmaVez);
  let pagina: Pagina;
  afterEach(() => {
    pagina.atenderApoios();
    pagina.atenderPendencias();
    pagina.http.verify();
  });

  it('combina a dica com o erro e o aviso quando aparecem', async () => {
    pagina = await montarPagina([]);
    await pagina.abrirCriacao();
    const campo = pagina.elemento('[formcontrolname="codigo"]');
    expect(campo).not.toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-dado-codigo-dica');
    pagina.edicao.form.controls.nome.setValue('A'.repeat(100));
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-dado-codigo-dica cfg-dado-codigo-aviso',
    );
    pagina.edicao.form.controls.codigo.markAsTouched();
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-dado-codigo-dica cfg-dado-codigo-erro cfg-dado-codigo-aviso',
    );
    pagina.edicao.form.controls.codigo.setValue('CODIGO');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-dado-codigo-dica');
    pagina.edicao.form.controls.codigo.setValue('');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-dado-codigo-dica cfg-dado-codigo-erro',
    );
  });
});
