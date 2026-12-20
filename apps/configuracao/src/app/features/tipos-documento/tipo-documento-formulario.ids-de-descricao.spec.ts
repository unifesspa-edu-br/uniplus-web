import { afterEach, describe, expect, it } from 'vitest';
import { montarPagina, type Pagina } from './tipos-documento.testing';

describe('Descrição do código do tipo de documento', () => {
  let pagina: Pagina;
  afterEach(() => pagina.encerrar());

  it('combina a dica com o erro e o aviso quando aparecem', async () => {
    pagina = await montarPagina([]);
    await pagina.abrirCadastro();
    const campo = pagina.campo('codigo');
    expect(campo).not.toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-tdoc-codigo-dica');
    pagina.edicao.form.controls.nome.setValue('A'.repeat(100));
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-tdoc-codigo-dica cfg-tdoc-codigo-aviso',
    );
    pagina.edicao.form.controls.codigo.markAsTouched();
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-tdoc-codigo-dica cfg-tdoc-codigo-erro cfg-tdoc-codigo-aviso',
    );
    pagina.edicao.form.controls.codigo.setValue('CODIGO');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe('cfg-tdoc-codigo-dica');
    pagina.edicao.form.controls.codigo.setValue('');
    await pagina.propagar();
    expect(campo.getAttribute('aria-describedby')).toBe(
      'cfg-tdoc-codigo-dica cfg-tdoc-codigo-erro',
    );
  });
});
