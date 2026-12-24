import { afterEach, describe, expect, it } from 'vitest';
import { ListasDeConferenciaPage } from './listas-de-conferencia.page';
import { problema } from '../../shared/cadastro-em-teste/pagina-de-cadastro.testing';
import { TelaDasListas, URL, lista } from './listas-de-conferencia.testing';

const DESATIVADA = { ...lista, id: 'lista-2', codigo: 'LISTA_ANTIGA', ativo: false };

describe('ListasDeConferenciaPage', () => {
  const tela = new TelaDasListas<ListasDeConferenciaPage>();

  afterEach(() => tela.desmontar());

  async function montar(manter = true): Promise<void> {
    await tela.montar(ListasDeConferenciaPage, { manter });
    tela.controller.expectOne((r) => r.url === URL).flush([lista, DESATIVADA]);
    await tela.interacao.propagar();
  }

  async function confirmar(): Promise<void> {
    await tela.clicar(
      'cfg-confirmacao-de-remocao .btn--danger, cfg-confirmacao-de-remocao .btn--primary',
    );
  }

  it('mostra cada lista com a quantidade de itens e a situação', async () => {
    await montar();
    expect(tela.texto).toContain('LISTA_DE_TESTE');
    expect(tela.texto).toContain('2 itens');
    expect(tela.texto).toContain('Desativada');
  });

  it('quem só consulta abre a lista e não vê ação de alteração', async () => {
    await montar(false);
    expect(
      tela.raiz.querySelector('a[aria-label="Consultar a lista LISTA_DE_TESTE"]'),
    ).not.toBeNull();
    expect(tela.raiz.querySelector('button[aria-label^="Desativar"]')).toBeNull();
    expect(tela.raiz.querySelector('button[aria-label^="Reativar"]')).toBeNull();
    expect(tela.texto).not.toContain('Nova lista');
  });

  it.each([
    [null, 'Não há lista de conferência com a busca e a situação escolhidas.'],
    ['rel="next"', 'Nenhuma lista desta página atende à busca. Há listas em outras páginas.'],
  ])('sem resultado na busca, diz até onde procurou (%s)', async (relacao, aviso) => {
    await tela.montar(ListasDeConferenciaPage);
    const link = relacao === null ? '' : `<${URL}?cursor=abc&direction=next>; ${relacao}`;
    tela.controller.expectOne((r) => r.url === URL).flush([lista], { headers: { Link: link } });
    await tela.interacao.propagar();
    await tela.digitar('input[type="search"]', 'inexistente');
    expect(tela.texto).toContain(aviso);
    const alcance = 'A busca procura só nas listas desta página.';
    expect(tela.texto.includes(alcance)).toBe(relacao !== null);
  });

  it('mostra a falha da leitura e lê de novo quando a pessoa pede', async () => {
    await tela.montar(ListasDeConferenciaPage);
    const [corpo, opcoes] = problema(500, 'uniplus.x', 'Falha ao ler as listas');
    tela.controller.expectOne((r) => r.url === URL).flush(corpo, opcoes);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('Não foi possível carregar as listas');
    expect(tela.texto).not.toContain('Nenhuma lista encontrada');
    await tela.clicar('ui-falha-de-leitura button');
    tela.controller.expectOne((r) => r.url === URL).flush([lista]);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('LISTA_DE_TESTE');
  });

  it('pede a página seguinte pelo cursor da resposta', async () => {
    await tela.montar(ListasDeConferenciaPage);
    const Link = `<${URL}?cursor=abc&direction=next>; rel="next"`;
    tela.controller.expectOne((r) => r.url === URL).flush([lista], { headers: { Link } });
    await tela.interacao.propagar();
    await tela.clicar('ui-pager button[data-pager="next"]');
    const pedido = tela.controller.expectOne((r) => r.url === URL);
    expect(pedido.request.params.get('cursor')).toBe('abc');
    pedido.flush([DESATIVADA]);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('LISTA_ANTIGA');
  });

  it('desativa depois da confirmação, anuncia e relê a lista', async () => {
    await montar();
    tela.interacao.pelaEtiqueta('Desativar a lista LISTA_DE_TESTE').click();
    await tela.interacao.propagar();
    expect(tela.texto).toContain('A mudança não altera os processos que já usam esta lista.');
    await confirmar();
    const pedido = tela.controller.expectOne(`${URL}/lista-1`);
    expect(pedido.request.method).toBe('DELETE');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await tela.interacao.propagar();
    tela.controller.expectOne((r) => r.url === URL).flush([DESATIVADA]);
    await tela.interacao.propagar();
    expect(tela.interacao.elemento('[role="status"].sr-only').textContent).toContain('desativada');
  });

  it('reativa a lista desativada', async () => {
    await montar();
    tela.interacao.pelaEtiqueta('Reativar a lista LISTA_ANTIGA').click();
    await tela.interacao.propagar();
    await confirmar();
    const pedido = tela.controller.expectOne(`${URL}/lista-2/ativacao`);
    expect(pedido.request.method).toBe('POST');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await tela.interacao.propagar();
    tela.controller.expectOne((r) => r.url === URL).flush([lista]);
    await tela.interacao.propagar();
  });

  it('não promete escolha ao reativar lista com item condicional', async () => {
    await montar();
    tela.interacao.pelaEtiqueta('Reativar a lista LISTA_ANTIGA').click();
    await tela.interacao.propagar();
    expect(tela.texto).toContain('por ter item com condição, ainda não pode ser escolhida');
  });

  it('a recusa fica no diálogo e a lista é relida', async () => {
    await montar();
    tela.interacao.pelaEtiqueta('Desativar a lista LISTA_DE_TESTE').click();
    await tela.interacao.propagar();
    await confirmar();
    const [corpo, opcoes] = problema(422, 'uniplus.x', 'A lista já está desativada.');
    tela.controller.expectOne(`${URL}/lista-1`).flush(corpo, opcoes);
    await tela.interacao.propagar();
    tela.controller.expectOne((r) => r.url === URL).flush([DESATIVADA]);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('Não foi possível alterar a lista LISTA_DE_TESTE');
  });
});
