import { TestRequest } from '@angular/common/http/testing';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { ESPERA_DA_DIGITACAO_MS } from '@uniplus/shared-ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CURSOS_URL,
  CursosPageMontada,
  cursoSeed,
  montarCursosPage,
} from './cursos.listagem.testing';
import { ESCRITA, LISTA, engCiv, montarPagina, sucesso } from './cursos.testing';

const revisado = { ...engCiv, nome: 'Engenharia revisada' };

describe('Cursos — releitura depois de salvar', () => {
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => vi.useRealTimers());

  it('ao salvar durante uma busca, cancela a consulta anterior e mostra o gravado', async () => {
    const p = await montarPagina([engCiv]);
    const busca = p.elemento<HTMLInputElement>('input[type="search"]');
    busca.value = 'eng';
    busca.dispatchEvent(new Event('input'));
    await p.propagar();
    await p.abrirEdicao(engCiv);
    p.preencher('nome', revisado.nome);
    const escrita = await p.enviar(`${ESCRITA}/${engCiv.id}`);
    await passarOTempo(ESPERA_DA_DIGITACAO_MS);
    await p.propagar();
    const antiga = p.http.expectOne((r) => r.url === LISTA);

    escrita.flush(...sucesso());
    await p.propagar();

    expect(antiga.cancelled).toBe(true);
    const nova = p.http.expectOne((r) => r.url === LISTA);
    expect(nova.request.params.get('q')).toBe('eng');
    nova.flush([revisado]);
    await p.propagar();
    expect(p.fixture.nativeElement.textContent).toContain(revisado.nome);
    expect(p.edicao.gravando()).toBe(false);
    p.encerrar();
  });

  async function salvarEdicao(p: CursosPageMontada): Promise<void> {
    p.edicao.abrirEdicao(cursoSeed);
    p.edicao.form.controls.nome.setValue(revisado.nome);
    p.edicao.salvar();
    p.controller.expectOne(`${ESCRITA}/${cursoSeed.id}`).flush(...sucesso());
    await p.propagate();
  }

  const consulta = (p: CursosPageMontada): TestRequest =>
    p.controller.expectOne((r) => r.url === CURSOS_URL);

  it('ao salvar durante a consulta inicial, cancela a consulta anterior e mostra o gravado', async () => {
    const p = montarCursosPage();
    p.responderGrupos();
    await p.propagate();
    const inicial = consulta(p);

    await salvarEdicao(p);

    expect(inicial.cancelled).toBe(true);
    consulta(p).flush([revisado]);
    await p.propagate();
    expect(p.store.cursos().map((curso) => curso.nome)).toEqual([revisado.nome]);
    expect(p.edicao.gravando()).toBe(false);
    p.encerrar();
  });

  it('ao salvar numa página seguinte, volta à primeira', async () => {
    const p = montarCursosPage();
    p.responderGrupos();
    await p.propagate();
    const headers = { Link: `<${CURSOS_URL}?cursor=p2&direction=next>; rel="next"` };
    consulta(p).flush([cursoSeed], { headers });
    await p.propagate();
    p.store.proximaPagina();
    await p.propagate();
    consulta(p).flush([cursoSeed]);
    await p.propagate();

    await salvarEdicao(p);

    const primeira = consulta(p);
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([revisado]);
    await p.propagate();
    p.encerrar();
  });
});
