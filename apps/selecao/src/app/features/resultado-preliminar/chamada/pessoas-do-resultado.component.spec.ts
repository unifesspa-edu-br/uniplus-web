import { ParticipacaoNoResultadoPreliminarCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  PREVISTOS,
  abrirResultadoPreliminar,
  conferencia,
  pessoaDoResultado,
  type Resposta,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';

const PROXIMA = { Link: '<http://api/pessoas?cursor=c2&direction=next>; rel="next"' };

async function abrir(pessoas: object, resposta: Resposta = {}): Promise<TelaDoResultado> {
  const tela = await abrirResultadoPreliminar(ENDERECO_DA_CHAMADA);
  await tela.responder(PREVISTOS, { nomeDoProcesso: 'Processo seletivo 2027', fases: [] });
  await tela.responder(CONFERENCIA, conferencia());
  await tela.responder(PESSOAS, pessoas, resposta);
  return tela;
}

const secao = (tela: TelaDoResultado) =>
  tela.raiz().querySelector('sel-pessoas-do-resultado') as HTMLElement;
const colunas = (tela: TelaDoResultado) =>
  [...secao(tela).querySelectorAll('thead th')].map((th) => th.textContent?.trim());

describe('PessoasDoResultadoComponent', () => {
  it('mostra cada motivo do indeferimento com os seus itens do edital', async () => {
    const tela = await abrir([pessoaDoResultado()]);

    const motivos = [...secao(tela).querySelectorAll('tbody ul ul li')].map((item) =>
      item.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(motivos).toEqual([
      'Documento ilegível Itens do edital: 9.33.1, 9.34',
      'Documento fora do prazo de validade',
    ]);
    expect(colunas(tela)).toEqual(['Inscrição', 'Participação', 'Análises']);
  });

  it('diz que não há análise de quem não enviou', async () => {
    const tela = await abrir([
      pessoaDoResultado({
        participacao: {
          codigo: ParticipacaoNoResultadoPreliminarCodigo.SEM_ENVIO,
          rotulo: 'Sem envio',
        },
        analises: [],
      }),
    ]);

    expect(secao(tela).textContent).toContain('Sem envio');
    expect(secao(tela).textContent).toContain('Sem análise');
  });

  it.each([
    ['omitido', {}],
    ['nulo', { numeroInscricao: null }],
  ])('com o número da inscrição %s, mostra o resto e diz o que falta', async (_, numero) => {
    const { numeroInscricao, ...pessoa } = pessoaDoResultado();
    expect(numeroInscricao).toBeDefined();
    const tela = await abrir([{ ...pessoa, ...numero }]);

    expect(colunas(tela)).toEqual(['Participação', 'Análises']);
    expect(secao(tela).textContent).toContain('O número de inscrição não é exibido');
  });

  it.each([
    ['omitidas', {}],
    ['nulas', { analises: null }],
  ])('com as análises %s, não mostra a coluna nem diz que não há análise', async (_, campo) => {
    const { analises, ...pessoa } = pessoaDoResultado();
    expect(analises).toBeDefined();
    const tela = await abrir([{ ...pessoa, ...campo }]);

    expect(colunas(tela)).toEqual(['Inscrição', 'Participação']);
    expect(secao(tela).textContent).not.toContain('Sem análise');
  });

  it('com a participação omitida, não mostra a coluna', async () => {
    const { participacao, ...pessoa } = pessoaDoResultado();
    expect(participacao).toBeDefined();
    const tela = await abrir([pessoa]);

    expect(colunas(tela)).toEqual(['Inscrição', 'Análises']);
  });

  it('diz que a lista não está disponível quando a API não reconhece o acesso', async () => {
    const tela = await abrir({ title: 'Não encontrado', status: 404 }, { status: 404 });

    expect(secao(tela).querySelector('table')).toBeNull();
    expect(secao(tela).textContent).toContain('deixou de ter acesso');
  });

  it('não pede outra página enquanto a conferência é relida', async () => {
    const tela = await abrir([pessoaDoResultado()], { cabecalhos: PROXIMA });

    await tela.clicar('Conferir de novo');
    await tela.clicar('Próximo');

    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
    const proximo = tela.botao('Próximo');
    expect(proximo?.getAttribute('aria-disabled')).toBe('true');
    const motivo = proximo?.getAttribute('aria-describedby');
    expect(tela.raiz().querySelector(`#${motivo}`)?.textContent).toContain('em andamento');
    await tela.responder(CONFERENCIA, conferencia());
    await tela.responder(PESSOAS, [pessoaDoResultado()]);
  });

  it('marca a paginação como indisponível enquanto lê a página seguinte', async () => {
    const tela = await abrir([pessoaDoResultado()], { cabecalhos: PROXIMA });

    await tela.clicar('Próximo');

    const proximo = tela.botao('Próximo');
    expect(proximo?.getAttribute('aria-disabled')).toBe('true');
    const motivo = proximo?.getAttribute('aria-describedby');
    expect(secao(tela).querySelector(`#${motivo}`)?.textContent).toContain('Carregando');
    await tela.responder(PESSOAS, [pessoaDoResultado()]);
  });

  it('diz que a chamada não tem pessoas quando a lista vem vazia', async () => {
    const tela = await abrir([]);

    expect(secao(tela).textContent).toContain('Nenhuma pessoa convocada nesta chamada.');
  });

  it('tira as linhas da tela quando a página seguinte já não é encontrada', async () => {
    const tela = await abrir([pessoaDoResultado()], { cabecalhos: PROXIMA });

    await tela.clicar('Próximo');
    await tela.responder(PESSOAS, { title: 'Não encontrado', status: 404 }, { status: 404 });

    expect(secao(tela).querySelector('table')).toBeNull();
    expect(secao(tela).textContent).toContain('deixou de ter acesso');
  });

  it('não traz de volta as linhas recusadas enquanto confere de novo', async () => {
    const tela = await abrir([pessoaDoResultado()], { cabecalhos: PROXIMA });
    await tela.clicar('Próximo');
    await tela.responder(PESSOAS, { title: 'Não encontrado', status: 404 }, { status: 404 });

    await tela.clicar('Conferir de novo');

    expect(secao(tela).querySelector('table')).toBeNull();
    await tela.responder(CONFERENCIA, conferencia());
    await tela.responder(PESSOAS, [pessoaDoResultado({ numeroInscricao: '2027-000002' })]);
    expect(secao(tela).textContent).toContain('2027-000002');
  });

  it('pede de novo ao conferir quando a primeira página foi recusada', async () => {
    const tela = await abrir({ title: 'Não encontrado', status: 404 }, { status: 404 });

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, conferencia());
    await tela.responder(PESSOAS, [pessoaDoResultado()]);

    expect(secao(tela).textContent).toContain('2027-000001');
  });

  it('tira as pessoas junto quando a conferência já não é encontrada', async () => {
    const tela = await abrir([pessoaDoResultado()]);

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, { title: 'Não encontrado', status: 404 }, { status: 404 });

    expect(tela.raiz().querySelector('sel-pessoas-do-resultado')).toBeNull();
    expect(tela.texto()).not.toContain('2027-000001');
  });

  it('relê a primeira página das pessoas ao conferir de novo', async () => {
    const tela = await abrir([pessoaDoResultado()]);

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, conferencia());
    await tela.responder(PESSOAS, [pessoaDoResultado({ numeroInscricao: '2027-000002' })]);

    expect(secao(tela).textContent).toContain('2027-000002');
  });

  it('oferece tentar de novo quando o registro de acesso falha', async () => {
    const problema = { title: 'O acesso não pôde ser registrado', status: 503 };
    const tela = await abrir(problema, { status: 503 });

    expect(secao(tela).querySelector('table')).toBeNull();
    await tela.clicar('Tentar novamente');
    await tela.responder(PESSOAS, [pessoaDoResultado()]);

    expect(secao(tela).textContent).toContain('2027-000001');
  });
});
