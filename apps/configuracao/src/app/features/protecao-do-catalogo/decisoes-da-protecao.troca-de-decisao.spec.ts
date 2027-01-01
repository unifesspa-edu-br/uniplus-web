import { afterEach, beforeEach, beforeAll, describe, expect, it } from 'vitest';
import {
  URL_DA_FILA,
  abrirAbaDeDecisoes,
  botaoPorTexto,
  clicar,
  decisaoDoDado,
  decisaoDoTipo,
  detalheDoLaudo,
  laudo,
  montarPagina,
  problema,
  rural,
  type PaginaMontada,
  compilarPaginaUmaVez,
} from './protecao-do-catalogo.testing';

const APROVAR = 'configuracao:protecao-do-catalogo:aprovar';
const ERRO_INTERNO = problema(500, 'uniplus.internal.unexpected', 'Erro interno');
const URL_DO_DADO = `${URL_DA_FILA}/dados/${rural.id}`;
const URL_DO_TIPO = `${URL_DA_FILA}/tipos-documento/${laudo.id}`;

describe('Aba Decisões — troca da decisão aberta durante a tentativa', () => {
  beforeAll(compilarPaginaUmaVez);
  let pagina: PaginaMontada;

  beforeEach(async () => {
    pagina = montarPagina([APROVAR]);
    await abrirAbaDeDecisoes(pagina, '?aba=decisoes', [decisaoDoDado, decisaoDoTipo], {});
  });

  afterEach(() => {
    for (const req of pagina.controller.match(() => true).filter((r) => !r.cancelled))
      req.flush(...ERRO_INTERNO);
    pagina.encerrar();
  });

  const linhas = (): NodeListOf<Element> =>
    pagina.tela.querySelectorAll('tbody .table-responsive__alvo');
  const painel = (): Element =>
    pagina.tela.querySelector('dialog[aria-label="Detalhe da decisão"]') as Element;
  const situacao = (): string =>
    painel().querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim() ?? '';

  it('a primeira falha da decisão nova não é anunciada como nova tentativa repetida', async () => {
    clicar(linhas()[0], 'a primeira decisão');
    await pagina.assentar();
    pagina.controller.expectOne(URL_DO_DADO).flush(...ERRO_INTERNO);
    await pagina.assentar();
    clicar(botaoPorTexto(painel(), 'Tentar novamente'));
    await pagina.assentar();

    clicar(linhas()[1], 'a segunda decisão');
    await pagina.assentar();
    for (const req of pagina.controller.match(URL_DO_DADO).filter((r) => !r.cancelled)) {
      req.flush(...ERRO_INTERNO);
    }
    pagina.controller.expectOne(URL_DO_TIPO).flush(...ERRO_INTERNO);
    await pagina.assentar();

    expect(painel().textContent).not.toContain('também falhou');
    expect(situacao()).toBe('');

    clicar(botaoPorTexto(painel(), 'Tentar novamente'));
    await pagina.assentar();
    const novaTentativa = pagina.controller.expectOne(URL_DO_TIPO);
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush(detalheDoLaudo);
    await pagina.assentar();
    expect(painel().textContent).not.toContain('Não foi possível carregar o histórico');
    expect(situacao()).toBe('');
  });
});
