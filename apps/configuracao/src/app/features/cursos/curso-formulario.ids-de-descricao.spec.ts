import { describe, expect, it } from 'vitest';
import { CURSOS_URL, cursoSeed, GRUPOS_URL, montarCursosPage } from './cursos.listagem.testing';

describe('descrição do grupo do curso', () => {
  it('associa a falha e o erro do campo na mesma ordem', async () => {
    const pagina = montarCursosPage();
    pagina.controller.expectOne((r) => r.url === CURSOS_URL).flush([cursoSeed]);
    await pagina.propagate();
    pagina.edicao.abrirEdicao(cursoSeed);
    pagina.controller.expectOne(GRUPOS_URL).flush([], { status: 503, statusText: 'Indisponível' });
    pagina.edicao.form.controls.grupoAreaEnem.setErrors({ required: true });
    pagina.edicao.form.controls.grupoAreaEnem.markAsTouched();
    pagina.fixture.detectChanges();
    const campo = (pagina.fixture.nativeElement as HTMLElement).querySelector(
      '#cfg-curso-grupo-area-enem',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-curso-grupos-falha cfg-curso-grupo-erro',
    );
    pagina.edicao.form.controls.grupoAreaEnem.setErrors(null);
    pagina.fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-curso-grupos-falha');
    pagina.controller.verify();
  });
});
