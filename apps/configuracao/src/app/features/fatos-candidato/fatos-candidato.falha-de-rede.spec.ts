import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { atenderHistoricosDoDrawer } from '../../shared/protecao-do-catalogo/historicos-do-drawer.testing';
import { LISTA, Pagina, montarPagina, compilarPaginaUmaVez } from './fatos-candidato.testing';
import { emManutencao, trabalha } from './fatos-candidato.fixtures';

describe('FatosCandidatoPage — falha de rede', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    atenderHistoricosDoDrawer(p.http);
    p.http.verify();
  });

  it('a falha sem resposta da API diz que não conectou e deixa tentar de novo', async () => {
    p = await montarPagina([]);
    p.store.recarregar();
    await p.propagar();
    p.http
      .expectOne((r) => r.url === LISTA && r.method === 'GET')
      .error(new ProgressEvent('error'));
    await p.propagar();

    expect(p.texto('ui-alert')).toContain(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
    await p.acionar(p.botaoPeloTexto('Tentar novamente') as HTMLButtonElement);
    p.pedidoDaLista().flush([emManutencao(trabalha)]);
    await p.propagar();
    expect(p.texto()).not.toContain(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });
});
