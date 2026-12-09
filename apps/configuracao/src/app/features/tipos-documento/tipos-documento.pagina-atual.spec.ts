import { afterEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  LISTA,
  Pagina,
  diploma,
  laudo,
  montarPagina,
  rg,
  sucesso,
  criado,
} from './tipos-documento.testing';

const SEGUNDA = {
  headers: { Link: '</api/tipos-documento?cursor=abc&direction=next>; rel="next"' },
};

describe('TiposDocumentoPage — página após salvar', () => {
  let p: Pagina;
  afterEach(() => p.encerrar());

  async function irParaSegundaPagina(): Promise<void> {
    p = await montarPagina([rg]);
    p.store.recarregar();
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA).flush([rg], SEGUNDA);
    await p.propagar();
    p.store.proximaPagina();
    await p.propagar();
    p.http.expectOne((r) => r.params.get('cursor') === 'abc').flush([laudo, diploma]);
    await p.propagar();
  }

  const nomes = (): string[] => p.store.tipos().map((t) => t.nome);

  it('a edição relê a mesma página e mostra o item atualizado (CA-01, CA-02)', async () => {
    await irParaSegundaPagina();
    await p.abrirEdicao(laudo);
    p.preencher('nome', 'Laudo revisado');
    (await p.enviar(`${ESCRITA}/${laudo.id}`)).flush(...sucesso());
    await p.propagar();

    const releitura = p.http.expectOne((r) => r.url === LISTA);
    expect(releitura.request.params.get('cursor')).toBe('abc');
    expect(releitura.request.params.get('direction')).toBe('next');
    releitura.flush([{ ...laudo, nome: 'Laudo revisado' }, diploma]);
    p.atenderProtecao();
    await p.propagar();

    expect(nomes()).toEqual(['Laudo revisado', diploma.nome]);
  });

  it('a busca e o filtro de categoria seguem ativos depois de salvar (CA-03)', async () => {
    await irParaSegundaPagina();
    p.store.termoBusca.set('laudo');
    p.store.filtroCategoria.set(laudo.categoria);
    await p.abrirEdicao(laudo);
    p.preencher('nome', 'Laudo revisado');
    (await p.enviar(`${ESCRITA}/${laudo.id}`)).flush(...sucesso());
    await p.propagar();
    p.http
      .expectOne((r) => r.params.get('cursor') === 'abc')
      .flush([{ ...laudo, nome: 'Laudo revisado' }, diploma]);
    p.atenderProtecao();
    await p.propagar();

    expect(p.store.termoBusca()).toBe('laudo');
    expect(p.store.filtroCategoria()).toBe(laudo.categoria);
    expect(p.store.tiposFiltrados().map((t) => t.nome)).toEqual(['Laudo revisado']);
  });

  it('depois da releitura, o Editar volta a abrir o formulário', async () => {
    await irParaSegundaPagina();
    await p.abrirEdicao(laudo);
    (await p.enviar(`${ESCRITA}/${laudo.id}`)).flush(...sucesso());
    await p.propagar();
    p.http.expectOne((r) => r.url === LISTA).flush([laudo, diploma]);
    p.atenderProtecao();
    await p.propagar();

    expect(p.edicao.gravando()).toBe(false);
    await p.abrirEdicao(diploma);
    expect(p.edicao.aberto()).toBe(true);
  });

  it('abre a edição de um tipo cuja lista de formatos veio nula da API', async () => {
    p = await montarPagina([{ ...rg, formatosAceitos: null as never }]);
    await p.abrirEdicao(rg);

    expect(p.edicao.aberto()).toBe(true);
  });

  it('sem tamanho na leitura, o campo abre vazio e o salvar não envia requisição', async () => {
    p = await montarPagina([{ ...rg, tamanhoMaximoBytes: undefined as never }]);
    await p.abrirEdicao(rg);

    expect(p.edicao.form.controls.tamanhoMaximoMb.value).toBeNull();
    await p.enviarSemRequisicao();
  });

  it('criar continua voltando à primeira página (fora do escopo)', async () => {
    await irParaSegundaPagina();
    await p.abrirCadastro();
    const post = await p.enviar(ESCRITA);
    post.flush(...criado());
    await p.propagar();

    const primeira = p.http.expectOne((r) => r.url === LISTA);
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([rg]);
    p.atenderProtecao();
    await p.propagar();
  });
});
