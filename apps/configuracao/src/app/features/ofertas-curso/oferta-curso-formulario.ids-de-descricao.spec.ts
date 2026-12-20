import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { montarPagina, Pagina } from './ofertas-curso.testing';

describe('descrição dos campos da oferta', () => {
  let pagina: Pagina;
  beforeEach(async () => {
    pagina = await montarPagina();
    await pagina.abrirCadastro();
  });
  afterEach(() => pagina.encerrar());

  it('associa a dica e o erro na ordem em que aparecem', async () => {
    const campo = (pagina.fixture.nativeElement as HTMLElement).querySelector(
      '[formcontrolname="codigo"]',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-oferta-codigo-dica');
    pagina.edicao.form.controls.codigo.setErrors({ required: true });
    pagina.edicao.form.controls.codigo.markAsTouched();
    await pagina.propagar();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-oferta-codigo-dica cfg-oferta-codigo-erro',
    );
  });

  it('retira a descrição quando não há dica nem erro', async () => {
    const campo = (pagina.fixture.nativeElement as HTMLElement).querySelector(
      '[formcontrolname="codigoEmec"]',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
    pagina.edicao.form.controls.codigoEmec.setErrors({ required: true });
    pagina.edicao.form.controls.codigoEmec.markAsTouched();
    await pagina.propagar();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-oferta-codigoEmec-erro');
  });
});
