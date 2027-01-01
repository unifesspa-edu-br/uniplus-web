import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  URL_DA_FILA,
  botaoPorTexto,
  clicar,
  detalheDoDado,
  laudo,
  montarPagina,
  problema,
  rural,
  type PaginaMontada,
  compilarPaginaUmaVez,
} from './protecao-do-catalogo.testing';

const APROVAR = 'configuracao:protecao-do-catalogo:aprovar';
const ERRO_INTERNO = problema(500, 'uniplus.internal.unexpected', 'Erro interno');

describe('ProtecaoDoCatalogoPage — troca do item aberto durante a tentativa', () => {
  beforeAll(compilarPaginaUmaVez);
  let pagina: PaginaMontada;

  beforeEach(async () => {
    pagina = montarPagina([APROVAR]);
    await pagina.carregarFila([laudo, rural]);
  });

  afterEach(() => {
    for (const req of pagina.controller.match(() => true).filter((r) => !r.cancelled))
      req.flush(...ERRO_INTERNO);
    pagina.encerrar();
  });

  const linhaDe = (nome: string): Element =>
    pagina.tela.querySelector(`td button[aria-label="Ver o detalhe de ${nome}"]`) as Element;
  const drawer = (): Element =>
    pagina.tela.querySelector('dialog[aria-label^="Detalhe do item"]') as Element;
  const situacao = (): string =>
    drawer().querySelector('ui-situacao-da-nova-tentativa')?.textContent?.trim() ?? '';
  const abrir = async (nome: string, url: string): Promise<void> => {
    clicar(linhaDe(nome), 'a linha');
    await pagina.assentar();
    pagina.controller.expectOne(url).flush(...ERRO_INTERNO);
    await pagina.assentar();
  };

  it('a primeira falha do item novo não é anunciada como nova tentativa repetida', async () => {
    await abrir(laudo.nome, `${URL_DA_FILA}/tipos-documento/${laudo.id}`);
    clicar(botaoPorTexto(drawer(), 'Tentar novamente'));
    await pagina.assentar();
    await abrir(rural.nome, `${URL_DA_FILA}/dados/${rural.id}`);
    for (const req of pagina.controller
      .match(`${URL_DA_FILA}/tipos-documento/${laudo.id}`)
      .filter((r) => !r.cancelled)) {
      req.flush(...ERRO_INTERNO);
    }

    expect(drawer().textContent).not.toContain('também falhou');
    expect(situacao()).toBe('');

    clicar(botaoPorTexto(drawer(), 'Tentar novamente'));
    await pagina.assentar();
    const novaTentativa = pagina.controller.expectOne(`${URL_DA_FILA}/dados/${rural.id}`);
    expect(situacao()).toContain('Tentando novamente');
    novaTentativa.flush(detalheDoDado());
    await pagina.assentar();
    expect(drawer().textContent).toContain('Se o candidato mora em área rural.');
    expect(situacao()).toBe('');
  });
});
