import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import {
  CausaDaDecisaoPorAplicarCodigo as Causa,
  SituacaoDaDecisaoPorAplicarCodigo as Situacao,
  type DecisaoDeRecursoPorAplicar,
} from '@uniplus/shared-data/selecao';
import { instanteLegivel } from '@uniplus/shared-utils';
import { abrirClassificacao, calculosDe, ITEM_PRELIMINAR } from '../classificacao.testing';

const TELA = `/processo-seletivo/p1/classificacao/${ITEM_PRELIMINAR}`;
const ROTA = `${calculosDe(ITEM_PRELIMINAR)}/decisoes-de-recurso-por-aplicar`;
const DECIDIDA_EM = '2027-01-22T13:05:00Z';
const VAZIA = 'Não há decisão de recurso por aplicar.';
const CONFLITO = {
  codigo: Causa.CONFLITO_DO_INEP,
  rotulo: 'Há conflito no retorno do INEP. Resolva o conflito e reenvie.',
};
const AGUARDA = {
  codigo: Situacao.AGUARDA_APLICACAO_AUTOMATICA,
  rotulo: 'Aguarda a aplicação automática',
};
const PRECISA = { codigo: Situacao.PRECISA_DE_ACAO, rotulo: 'Precisa de ação' };

function decisao(id: string, causa: DecisaoDeRecursoPorAplicar['causa']) {
  const situacao = causa ? PRECISA : AGUARDA;
  return { decisaoId: id, julgamentoId: 'j1', decididaEm: DECIDIDA_EM, situacao, causa };
}

function celulas(raiz: HTMLElement): (string | undefined)[][] {
  return [...raiz.querySelectorAll('sel-lista-de-decisoes tbody tr')].map((linha) =>
    [...linha.children].map((celula) => celula.textContent?.trim()),
  );
}

describe('lista de decisões de recurso por aplicar', () => {
  it('a quem só consulta mostra data, código, situação e causa, e nada mais', async () => {
    const tela = await abrirClassificacao(TELA, [PERMISSAO.selecao.classificacaoConsultar]);
    await tela.responder(ROTA, [decisao('d1', CONFLITO), decisao('d2', null)]);

    const quando = instanteLegivel(DECIDIDA_EM);
    expect(celulas(tela.raiz())).toEqual([
      [quando, 'd1', PRECISA.rotulo, CONFLITO.rotulo],
      [quando, 'd2', AGUARDA.rotulo, '—'],
    ]);
    expect(tela.raiz().querySelector('sel-lista-de-decisoes tbody button')).toBeNull();
  });

  it('informa quando a primeira página está vazia', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(ROTA, []);
    expect(tela.texto()).toContain(VAZIA);
  });

  it('mostra falha, com nova tentativa, sem afirmar que a lista está vazia', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(ROTA, { title: 'Falha', status: 500 }, 500);
    expect(tela.texto()).toContain('Não foi possível carregar');
    expect(tela.botao('Tentar novamente')).toBeDefined();
    expect(tela.texto()).not.toContain(VAZIA);
  });

  it('sem acesso, mostra a explicação da API, e não uma lista vazia', async () => {
    const tela = await abrirClassificacao(TELA);
    const detail = 'Você não pode consultar a classificação desta unidade.';
    const code = 'uniplus.autorizacao.perfil.sem_permissao';
    await tela.responder(ROTA, { title: 'Acesso recusado', detail, status: 403, code }, 403);
    expect(tela.texto()).toContain(detail);
    expect(tela.texto()).not.toContain(VAZIA);
  });

  it('na recusa de negócio, mostra o motivo da API com o código, sem nova tentativa', async () => {
    const tela = await abrirClassificacao(TELA);
    const codigo = 'uniplus.selecao.classificacao.item_sem_decisao_de_classificacao';
    const detail = 'Este item não divulga o resultado da classificação.';
    await tela.responder(ROTA, { title: 'Recusa', detail, status: 422, code: codigo }, 422);

    const secao = tela.raiz().querySelector('sel-lista-de-decisoes');
    expect(secao?.textContent).toContain(detail);
    expect(secao?.textContent?.replace(/\s/g, '')).toContain(codigo);
    expect(tela.botao('Tentar novamente')).toBeUndefined();
    expect(tela.texto()).not.toContain(VAZIA);
  });

  it('usa o próximo cursor recebido no cabeçalho', async () => {
    const tela = await abrirClassificacao(TELA);
    await tela.responder(ROTA, [decisao('d1', null)], 200, {
      Link: `<${ROTA}?cursor=abc&direction=next>; rel="next"`,
    });
    const secao = tela.raiz().querySelector('sel-lista-de-decisoes');
    const botao = [...(secao?.querySelectorAll('button') ?? [])].find((item) =>
      item.textContent?.includes('Próximo'),
    );
    botao?.click();
    await new Promise((resolve) => setTimeout(resolve));
    const [pedido] = tela.pedidos(ROTA);
    expect(pedido.request.params.get('cursor')).toBe('abc');
  });
});
