import { TestRequest } from '@angular/common/http/testing';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CenarioDaPaginaDeUnidades,
  ESCRITA,
  LISTA,
  comLink,
  reitoria,
  sucesso,
} from './unidades.testing';

const revisada = { ...reitoria, nome: 'Reitoria revisada' };
const LINK_PARA_PROXIMA = '<.../unidades?cursor=next_123&direction=next>; rel="next"';

describe('Unidades — releitura depois de salvar', () => {
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => vi.useRealTimers());

  const consultas = (p: CenarioDaPaginaDeUnidades): TestRequest[] =>
    p.http.match((r) => r.url === LISTA);
  const consulta = (p: CenarioDaPaginaDeUnidades): TestRequest =>
    p.http.expectOne((r) => r.url === LISTA);

  async function concluirEscrita(p: CenarioDaPaginaDeUnidades, escrita: TestRequest) {
    escrita.flush(...sucesso());
    await p.propagar();
  }

  async function responderComARevisada(p: CenarioDaPaginaDeUnidades, nova: TestRequest) {
    nova.flush([revisada]);
    await p.propagar();
    expect(p.store.unidades().map((unidade) => unidade.nome)).toEqual([revisada.nome]);
    expect(p.edicao.gravando()).toBe(false);
  }

  it('ao salvar durante uma busca, cancela a consulta anterior e mostra o gravado', async () => {
    const p = await CenarioDaPaginaDeUnidades.abrir([reitoria]);
    await p.digitar(p.elemento<HTMLInputElement>('ui-filter-bar input[type="search"]'), 'reit');
    await p.abrirEdicao(reitoria);
    p.preencher('nome', revisada.nome);
    const escrita = await p.enviar(`${ESCRITA}/${reitoria.id}`);
    await p.digitarEAguardarBusca(
      p.elemento<HTMLInputElement>('ui-filter-bar input[type="search"]'),
      'reito',
    );
    const antiga = consulta(p);

    await concluirEscrita(p, escrita);

    expect(antiga.cancelled).toBe(true);
    const nova = consulta(p);
    expect(nova.request.params.get('q')).toBe('reito');
    await responderComARevisada(p, nova);
    p.http.verify();
  });

  it('ao salvar durante a consulta inicial, cancela a consulta anterior e mostra o gravado', async () => {
    const p = CenarioDaPaginaDeUnidades.abrirSemResposta();
    p.edicao.abrirEdicao(reitoria);
    await p.propagar();
    consultas(p).forEach((opcoes) => opcoes.flush([reitoria]));
    p.edicao.form.controls.nome.setValue(revisada.nome);
    p.edicao.salvar();

    await concluirEscrita(p, p.http.expectOne(`${ESCRITA}/${reitoria.id}`));

    expect(p.primeiraConsulta.cancelled).toBe(true);
    await responderComARevisada(p, consulta(p));
    p.http.verify();
  });

  it('ao salvar numa página seguinte, volta à primeira', async () => {
    const p = await CenarioDaPaginaDeUnidades.abrir([reitoria], comLink(LINK_PARA_PROXIMA));
    p.store.proximaPagina();
    await p.propagar();
    consulta(p).flush([reitoria]);
    await p.propagar();
    await p.abrirEdicao(reitoria);
    p.preencher('nome', revisada.nome);

    await concluirEscrita(p, await p.enviar(`${ESCRITA}/${reitoria.id}`));

    const primeira = consulta(p);
    expect(primeira.request.params.has('cursor')).toBe(false);
    await responderComARevisada(p, primeira);
    p.http.verify();
  });
});
