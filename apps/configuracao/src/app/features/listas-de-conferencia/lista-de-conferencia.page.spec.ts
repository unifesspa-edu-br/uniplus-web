import { afterEach, describe, expect, it } from 'vitest';
import { problema } from '../../shared/cadastro-em-teste/pagina-de-cadastro.testing';
import { ListaDeConferenciaPage } from './lista-de-conferencia.page';
import {
  CONDICOES,
  PAGINAS_DE_ERRO,
  comPaginaDeErro,
  TelaDasListas,
  URL,
  URL_DO_CATALOGO,
  lista,
} from './listas-de-conferencia.testing';

const NOME = 'input[formcontrolname="nome"]';
const texto = (posicao: number) => `li:nth-child(${posicao}) textarea[formcontrolname="texto"]`;
const chave = (posicao: number) => `li:nth-child(${posicao}) input[formcontrolname="chave"]`;

describe('ListaDeConferenciaPage', () => {
  const tela = new TelaDasListas<ListaDeConferenciaPage>();
  const valor = (seletor: string) => tela.interacao.elemento<HTMLInputElement>(seletor).value;

  afterEach(() => tela.desmontar());

  async function abrir(manter = true): Promise<void> {
    await tela.montar(ListaDeConferenciaPage, { id: 'lista-1', manter });
    tela.controller.expectOne(`${URL}/lista-1`).flush(lista);
    await tela.interacao.propagar();
    tela.controller.expectOne(URL_DO_CATALOGO).flush([]);
    await tela.interacao.propagar();
  }

  async function novaComUmItem(): Promise<void> {
    await tela.montar(ListaDeConferenciaPage);
    await tela.digitar(NOME, 'Conferência de cotas');
    await tela.clicar('#cfg-lista-adicionar-item');
    await tela.digitar(texto(1), 'Documento de renda legível');
  }

  describe('criação', () => {
    it('sugere o código e a chave, e envia sem o campo de condições', async () => {
      await novaComUmItem();
      expect(valor(chave(1))).toBe('item_documento_de_renda_legivel');
      await tela.enviar();
      const pedido = tela.controller.expectOne(URL);
      expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
      expect(pedido.request.body).toEqual({
        codigo: 'CONFERENCIA_DE_COTAS',
        nome: 'Conferência de cotas',
        descricao: null,
        itens: [{ chave: 'item_documento_de_renda_legivel', texto: 'Documento de renda legível' }],
      });
      pedido.flush('lista-9', { status: 201, statusText: 'Created' });
      await tela.interacao.propagar();
    });

    it('não envia com erros e mostra todos juntos, com o foco no primeiro', async () => {
      await tela.montar(ListaDeConferenciaPage);
      await tela.clicar('#cfg-lista-adicionar-item');
      await tela.enviar();
      expect(tela.texto).toContain('Revise a lista');
      expect(tela.texto).toContain('Nome: Campo obrigatório.');
      expect(tela.texto).toContain('Item 1, texto: Campo obrigatório.');
      expect(document.activeElement).toBe(tela.interacao.elemento(NOME));
    });

    it('mostra juntas as recusas do código e da chave repetidos, com código e página', async () => {
      await novaComUmItem();
      await tela.clicar('#cfg-lista-adicionar-item');
      await tela.digitar(texto(2), 'Outro ponto');
      await tela.digitar(chave(2), 'item_documento_de_renda_legivel');
      await tela.enviar();
      const recusas = [
        ['codigo', 'uniplus.configuracao.lista_de_conferencia.codigo_ja_existe'],
        ['itens[1].chave', 'uniplus.configuracao.lista_de_conferencia.chave_repetida'],
      ].map(([field, code]) => ({ field, code, message: `Recusa de ${field}` }));
      const [corpo, opcoes] = comPaginaDeErro(
        problema(422, 'uniplus.validacao', 'Dados inválidos', recusas),
      );
      tela.controller.expectOne(URL).flush(corpo, opcoes);
      await tela.interacao.propagar();
      const paginas = [...tela.raiz.querySelectorAll('ui-recusa-do-campo a')];
      expect(paginas.map((a) => a.getAttribute('href'))).toEqual(
        recusas.map(({ code }) => `${PAGINAS_DE_ERRO}${code}`),
      );
      for (const { code, message } of recusas) {
        expect(tela.texto).toContain(message);
        expect(tela.texto.replace(/ /g, '')).toContain(code);
      }
    });

    it.each(['itens[0].texto', 'itens[0].condicoes[0][0].valor'])(
      'mostra junto ao item a recusa da API de %s',
      async (field) => {
        await novaComUmItem();
        await tela.enviar();
        const recusa = { field, code: 'uniplus.x', message: 'Recusa do item.' };
        const [corpo, opcoes] = problema(422, 'uniplus.validacao', 'Dados inválidos', [recusa]);
        tela.controller.expectOne(URL).flush(corpo, opcoes);
        await tela.interacao.propagar();
        expect(tela.interacao.elemento('li:nth-child(1) ui-recusa-do-campo').textContent).toContain(
          recusa.message,
        );
        expect(tela.interacao.elemento('ui-alert [role="alert"]').textContent).toContain(
          recusa.message,
        );
      },
    );

    it('marca o código já existente no campo', async () => {
      await novaComUmItem();
      await tela.enviar();
      const [corpo, opcoes] = problema(
        409,
        'uniplus.configuracao.lista_de_conferencia.codigo_ja_existe',
        'Já existe lista com este código.',
      );
      tela.controller.expectOne(URL).flush(corpo, opcoes);
      await tela.interacao.propagar();
      expect(tela.texto).toContain('Já existe lista com este código.');
      expect(
        tela.interacao.elemento('input[formcontrolname="codigo"]').getAttribute('aria-invalid'),
      ).toBe('true');
    });
  });

  describe('edição', () => {
    it('mostra a situação de cada item e avisa sobre o item condicional', async () => {
      await abrir();
      expect(tela.texto).toContain('Vale para todas as pessoas que a banca avalia.');
      expect(tela.texto).toContain('Vale só para a pessoa cujos dados satisfazem');
      expect(tela.texto).toContain('Esta lista tem item com condição');
      expect(tela.texto).toContain('DADO_DE_TESTE');
    });

    it('devolve as condições gravadas sem mudança ao editar outro item', async () => {
      await abrir();
      await tela.digitar(texto(1), 'Primeiro ponto revisto');
      expect(valor(chave(1))).toBe('item_primeiro');
      await tela.enviar();
      const pedido = tela.controller.expectOne(`${URL}/lista-1`);
      expect(pedido.request.method).toBe('PUT');
      expect(pedido.request.body.itens).toEqual([
        { chave: 'item_primeiro', texto: 'Primeiro ponto revisto' },
        { chave: 'item_segundo', texto: 'Segundo ponto', condicoes: CONDICOES },
      ]);
      pedido.flush(null, { status: 204, statusText: 'No Content' });
      await tela.interacao.propagar();
      tela.controller.expectOne(`${URL}/lista-1`).flush(lista);
      await tela.interacao.propagar();
    });

    it('move o item, anuncia e mantém o foco nele', async () => {
      await abrir();
      await tela.clicar('button[aria-label="Mover para depois: item 1"]');
      expect(valor(chave(2))).toBe('item_primeiro');
      expect(tela.texto).toContain('Item 1 movido para a posição 2.');
      expect(document.activeElement).toBe(tela.interacao.pelaEtiqueta('Mover para antes: item 2'));
    });

    it('anuncia de novo a ação repetida com o mesmo texto', async () => {
      await abrir();
      const retirar = 'button[aria-label="Retirar o item 1"]';
      await tela.clicar(retirar);
      const anunciado = tela.interacao.elemento('ui-regiao-de-aviso p');
      await tela.clicar(retirar);
      expect(tela.interacao.elemento('ui-regiao-de-aviso p')).not.toBe(anunciado);
    });

    it('retira o item, anuncia e leva o foco ao que ocupa o lugar', async () => {
      await abrir();
      await tela.clicar('button[aria-label="Retirar o item 1"]');
      expect(tela.texto).toContain('Item 1 retirado.');
      expect(document.activeElement).toBe(tela.interacao.elemento(texto(1)));
    });
  });

  it('sem o catálogo, mostra as condições pelos códigos gravados', async () => {
    await tela.montar(ListaDeConferenciaPage, { id: 'lista-1' });
    tela.controller.expectOne(`${URL}/lista-1`).flush(lista);
    await tela.interacao.propagar();
    const [corpo, opcoes] = problema(500, 'uniplus.x', 'Falha no catálogo');
    tela.controller.expectOne(URL_DO_CATALOGO).flush(corpo, opcoes);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('As condições dos itens não podem ser mostradas pelo nome.');
    expect(tela.texto).toContain('DADO_DE_TESTE IGUAL true');
  });

  it('diz que a lista não existe quando a API não a encontra', async () => {
    await tela.montar(ListaDeConferenciaPage, { id: 'lista-1' });
    const [corpo, opcoes] = problema(404, 'uniplus.x', 'Não encontrada');
    tela.controller.expectOne(`${URL}/lista-1`).flush(corpo, opcoes);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('não encontrada');
  });

  it('mostra a falha da leitura e lê de novo quando a pessoa pede', async () => {
    await tela.montar(ListaDeConferenciaPage, { id: 'lista-1' });
    const [corpo, opcoes] = problema(500, 'uniplus.x', 'Falha ao ler a lista');
    tela.controller.expectOne(`${URL}/lista-1`).flush(corpo, opcoes);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('Não foi possível carregar a lista');
    expect(tela.raiz.querySelector('form')).toBeNull();
    await tela.clicar('ui-falha-de-leitura button');
    tela.controller.expectOne(`${URL}/lista-1`).flush({ ...lista, itens: [] });
    await tela.interacao.propagar();
    expect(tela.raiz.querySelector('form')).not.toBeNull();
  });

  it('avisa que a lista desativada não se reativa ao salvar', async () => {
    await tela.montar(ListaDeConferenciaPage, { id: 'lista-1' });
    const semCondicoes = { ...lista, ativo: false, itens: lista.itens.slice(0, 1) };
    tela.controller.expectOne(`${URL}/lista-1`).flush(semCondicoes);
    await tela.interacao.propagar();
    expect(tela.texto).toContain('Esta lista está desativada');
  });

  it('quem só consulta vê os itens sem campo nem botão', async () => {
    await abrir(false);
    expect(tela.texto).toContain('Primeiro ponto');
    expect(tela.raiz.querySelector('form, textarea, button[aria-label^="Retirar"]')).toBeNull();
  });
});
