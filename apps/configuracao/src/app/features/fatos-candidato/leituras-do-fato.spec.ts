import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Pagina, compilarPaginaUmaVez, montarPagina, problema } from './fatos-candidato.testing';

const causas = [
  { code: 'a', message: 'Limite acima do permitido.' },
  { code: 'b', message: 'Ordenação desconhecida.' },
];

describe('leitura de apoio do fato — recusa da API', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  it('a recusa com causas mostra o texto das causas, e não o título', async () => {
    p = await montarPagina([]);
    await p.acionar(p.novo());
    for (const req of p.http.match((r) => r.url.endsWith('/fases-canonicas'))) {
      req.flush(
        ...problema(422, { code: 'uniplus.validation_failed', traceId: 't', errors: causas }),
      );
    }
    await p.propagar();

    expect(p.texto()).toContain('Limite acima do permitido. Ordenação desconhecida.');
  });
});
