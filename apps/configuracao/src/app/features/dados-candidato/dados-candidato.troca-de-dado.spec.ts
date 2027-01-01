import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { corRaca, emManutencao, trabalha } from './dados-candidato.fixtures';
import {
  Pagina,
  compilarPaginaUmaVez,
  montarPagina,
  problema,
  urlDoDado,
} from './dados-candidato.testing';

describe('DadosCandidatoPage — troca do dado em edição durante a tentativa', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;

  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  it('a primeira falha do dado novo não é anunciada como nova tentativa repetida', async () => {
    p = await montarPagina([trabalha, corRaca]);
    await p.acionar(p.editar(trabalha));
    p.http.expectOne(urlDoDado(trabalha)).flush(...problema(500));
    await p.propagar();

    const drawer = p.drawerDoDado();
    await p.acionar(p.botaoPeloTexto('Tentar novamente', drawer) as HTMLButtonElement);
    await p.acionar(p.editar(corRaca));
    for (const req of p.http.match(urlDoDado(trabalha)).filter((r) => !r.cancelled)) {
      req.flush(...problema(500));
    }
    p.http.expectOne(urlDoDado(corRaca)).flush(...problema(500));
    await p.propagar();

    const situacao = (): string =>
      drawer.querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim() ?? '';
    expect(drawer.textContent).not.toContain('também falhou');
    expect(situacao()).toBe('');

    await p.acionar(p.botaoPeloTexto('Tentar novamente', drawer) as HTMLButtonElement);
    const novaTentativa = p.http.expectOne(urlDoDado(corRaca));
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush(emManutencao(corRaca));
    await p.propagar();
    expect(drawer.textContent).toContain('COR_RACA');
    expect(drawer.textContent).not.toContain('Não foi possível carregar o dado');
    expect(situacao()).toBe('');
  });
});
