import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  PaginaDePublicacoes,
  ROTA_ATOS,
  item,
  previstos,
  recusaDaApi,
  tick,
} from './publicacoes-do-processo.page.testing';

const ITENS_NAO_ENCONTRADOS = recusaDaApi(
  404,
  'uniplus.selecao.processo_seletivo.nao_encontrado',
  'As publicações previstas deste processo não foram encontradas.',
);
const ATOS_NAO_ENCONTRADOS = recusaDaApi(
  404,
  'uniplus.selecao.processo_seletivo.nao_encontrado',
  'Os documentos publicados deste processo não foram encontrados.',
);

describe('PublicacoesDoProcessoPage — falhas de leitura', () => {
  let pagina: PaginaDePublicacoes;

  beforeEach(() => {
    pagina = new PaginaDePublicacoes();
  });

  afterEach(() => pagina.controller.verify());

  const contagemDeDocumentos = () => pagina.host.querySelector('.list-count');

  it('mostra as duas recusas, e não listas vazias, a quem não alcança nenhuma leitura', async () => {
    await pagina.abrirComRecusa({ itens: ITENS_NAO_ENCONTRADOS, atos: ATOS_NAO_ENCONTRADOS });

    expect(pagina.host.textContent).toContain(ITENS_NAO_ENCONTRADOS.body.detail);
    expect(pagina.host.textContent).toContain(ATOS_NAO_ENCONTRADOS.body.detail);
    expect(pagina.host.querySelector('ui-empty-state')).toBeNull();
    expect(contagemDeDocumentos()).toBeNull();
  });

  it('com a lista de atos lida e vazia, mostra a contagem zero e o aviso de lista vazia', async () => {
    await pagina.abrirComRecusa({});

    expect(contagemDeDocumentos()?.textContent?.trim()).toBe('0');
    expect(pagina.host.textContent).toContain('Não há documentos publicados para mostrar');
  });

  it('a falha do catálogo de tipos oferece tentar de novo e relê só os tipos', async () => {
    await pagina.abrirPublicadoComFalhaEm('tipos');
    expect(pagina.host.textContent).toContain('Sem eles não é possível publicar um documento');

    pagina.botaoDe('Tentar novamente')?.click();
    pagina.fixture.detectChanges();
    pagina.responderTipos();
    await tick();
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();
    pagina.fixture.detectChanges();

    expect(pagina.host.textContent).not.toContain('Sem eles não é possível publicar um documento');
  });

  it('a falha da leitura do processo oferece tentar de novo e relê o processo', async () => {
    pagina.iniciar();
    pagina.falharProcesso();
    pagina.controller.expectOne(ROTA_ATOS).flush([]);
    pagina.responderTipos();
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();

    const tentar = Array.from(pagina.host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tentar novamente'),
    );
    expect(tentar).toBeDefined();
    tentar?.click();
    pagina.responderProcesso(SituacaoDoProcessoSeletivoCodigo.RASCUNHO);
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();

    expect(pagina.host.textContent).toContain('Medicina 2027');
  });

  it('a falha dos itens do edital oferece tentar de novo e relê só os itens', async () => {
    await pagina.abrirPublicadoComFalhaEm('previstos');
    expect(pagina.host.textContent).toContain('Não foi possível carregar os documentos previstos');

    pagina.botaoDe('Tentar novamente')?.click();
    await tick();
    pagina.responderPrevistos(previstos(item('preliminar')));
    await tick();
    await pagina.fixture.whenStable();
    pagina.fixture.detectChanges();

    expect(pagina.host.textContent).not.toContain(
      'Não foi possível carregar os documentos previstos',
    );
  });
});
