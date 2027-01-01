import { describe, expect, it } from 'vitest';

import {
  CAMPOS,
  CAMPOS_DIVULGAVEIS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  PREVISTOS,
  abrirResultadoPreliminar,
  conferencia,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';

const NOME_DO_PROCESSO = { nomeDoProcesso: 'Processo seletivo 2027', fases: [] };

async function abrir(resposta: object, status = 200): Promise<TelaDoResultado> {
  const tela = await abrirResultadoPreliminar(ENDERECO_DA_CHAMADA);
  await tela.responder(PREVISTOS, NOME_DO_PROCESSO);
  await tela.responder(CONFERENCIA, resposta, { status });
  if (status === 200) await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
  const temLista =
    status === 200 && !('contaPodeVerPessoas' in resposta && !resposta.contaPodeVerPessoas);
  if (temLista) await tela.responder(PESSOAS, []);
  return tela;
}

const linhas = (tela: TelaDoResultado) =>
  [...tela.raiz().querySelectorAll('sel-bancas-do-resultado tbody tr')].map((linha) =>
    [...linha.children].map((celula) => celula.textContent?.trim()),
  );

const textosDe = (tela: TelaDoResultado, seletor: string) =>
  [...tela.raiz().querySelectorAll(seletor)].map((item) => item.textContent?.trim());

describe('ConferenciaDaChamadaPage', () => {
  it('mostra cada banca com o que recebeu, concluiu e falta, e nomeia a que deve', async () => {
    const tela = await abrir(conferencia());

    expect(linhas(tela)).toEqual([
      ['Análise documental 1', '40', '40', '0'],
      ['Heteroidentificação 1', '12', '10', '2'],
    ]);
    expect(tela.texto()).toContain('Faltam avaliações em: Heteroidentificação 1.');
    expect(tela.texto()).toContain('1ª chamada · ciclo 1');
  });

  it('mostra o que impede publicar, na ordem que a API manda', async () => {
    const impedimentos = [
      { codigo: 'avaliacao', mensagem: 'Faltam 2 avaliações.' },
      { codigo: 'calendario', mensagem: 'O calendário não cobre o prazo de recurso.' },
    ];
    const tela = await abrir(conferencia({ impedimentos }));

    expect(textosDe(tela, 'sel-o-que-impede-publicar li')).toEqual([
      'Faltam 2 avaliações.',
      'O calendário não cobre o prazo de recurso.',
    ]);
  });

  it('sem impedimentos, fala só das análises e não diz que já pode publicar', async () => {
    const tela = await abrir(conferencia());

    expect(tela.texto()).toContain('A conferência não encontrou impedimento.');
    expect(tela.texto()).not.toContain('pode publicar');
  });

  it('mostra pelo nome os dados que o resultado pode divulgar, com a justificativa', async () => {
    const politicaDeDivulgacao = {
      numeroDaVersao: 2,
      camposPublicos: ['NOME', 'NUMERO_INSCRICAO'],
      justificativa: 'Exigência do item 9 do edital.',
    };
    const tela = await abrir(conferencia({ politicaDeDivulgacao }));

    expect(textosDe(tela, 'sel-politica-da-chamada li')).toEqual([
      'Nome completo',
      'Número da inscrição',
    ]);
    expect(tela.texto()).toContain('Exigência do item 9 do edital.');
  });

  it('diz que o prazo de recurso é uma previsão e que o fim já não é aceito', async () => {
    // Meia-noite em Belém do dia seguinte ao último dia do prazo.
    const prazoPrevisto = { inicio: '2027-02-12T12:00:00Z', fim: '2027-02-17T03:00:00Z' };
    const tela = await abrir(conferencia({ prazoPrevisto }));
    const texto = tela.texto().replace(/\s+/g, ' ');

    expect(texto).toContain(
      'Se o resultado fosse publicado agora, o recurso seria aceito a partir de',
    );
    expect(texto).toMatch(/e antes de 17\/02\/2027.{0,3}00:00\./);
    expect(texto).toContain(
      'Se o resultado desta chamada já foi publicado, vale o prazo aberto na publicação, e não esta previsão.',
    );
  });

  it('não afirma que não cabe recurso quando o prazo não vem', async () => {
    const tela = await abrir(conferencia({ prazoPrevisto: null }));

    expect(tela.texto()).toContain('Não há prazo previsto para mostrar.');
  });

  it('separa quem não enviou, quem espera banca e quem não tem banca definida', async () => {
    const tela = await abrir(conferencia());
    const itens = [...tela.raiz().querySelectorAll('sel-envio-dos-documentos li')].map((item) =>
      item.textContent?.replace(/\s+/g, ' ').trim(),
    );

    expect(itens).toEqual([
      'Não enviaram todos os formulários obrigatórios da chamada: 3',
      expect.stringContaining('ainda vão a uma banca prevista no edital: 2'),
      expect.stringContaining('não se sabe a que banca vão: 1'),
    ]);
  });

  it('com quantidades zeradas, continua a avisar quem fica fora delas', async () => {
    const zeros = { semEnvio: 0, aguardamEncaminhamento: { esperandoBanca: 0, naoDeterminado: 0 } };
    const tela = await abrir(conferencia(zeros));

    expect(tela.texto()).toContain('obrigatórios da chamada: 0');
    expect(tela.texto()).toContain('só em outra convocação não entra nestas quantidades');
  });

  it.each([
    ['omitidas', {}],
    ['nulas', { semEnvio: null, aguardamEncaminhamento: null }],
  ])('com o envio aberto e as quantidades %s, diz quando elas aparecem', async (_, quantidades) => {
    const { semEnvio, aguardamEncaminhamento, ...aberta } = conferencia();
    expect([semEnvio, aguardamEncaminhamento]).toHaveLength(2);
    const tela = await abrir({ ...aberta, ...quantidades });

    expect(tela.texto()).toContain('aparecem depois do fim do envio');
    expect(tela.texto()).not.toContain('Não enviaram todos');
  });

  it('relê só a pedido, anuncia e ignora o segundo clique durante a leitura', async () => {
    const tela = await abrir(conferencia());

    await tela.clicar('Conferir de novo');
    await tela.clicar('Conferir de novo');
    expect(tela.botao('Conferir de novo')?.getAttribute('aria-disabled')).toBe('true');
    expect(tela.texto()).toContain('Conferindo de novo');
    const motivo = tela.raiz().querySelector('#conferencia-em-andamento');
    expect(motivo?.textContent).toContain('A conferência está em andamento.');
    expect(motivo?.classList).not.toContain('sr-only');
    await tela.responder(CONFERENCIA, conferencia({ totalDePessoas: 46 }));

    expect(tela.texto()).toContain('Conferência atualizada.');
    expect(tela.raiz().querySelector('#conferencia-em-andamento')).toBeNull();
    expect(tela.texto()).toContain('46');
  });

  it('ao entrar outra conta, tira a conferência da tela e consulta de novo', async () => {
    const tela = await abrir(conferencia());

    await tela.entrarComOutraConta();

    expect(tela.raiz().querySelector('table')).toBeNull();
    await tela.responder(CONFERENCIA, conferencia({ totalDePessoas: 47 }));
    await tela.responder(PESSOAS, []);
    expect(tela.texto()).toContain('47');
  });

  it('não consulta as pessoas quando a conta não pode vê-las', async () => {
    const tela = await abrir(conferencia({ contaPodeVerPessoas: false }));

    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
    expect(tela.raiz().querySelector('sel-pessoas-do-resultado')).toBeNull();
    expect(tela.texto()).toContain('As pessoas desta chamada não são exibidas para a sua conta.');
  });

  it('só relê as pessoas depois de a nova conferência dizer que a conta as vê', async () => {
    const tela = await abrir(conferencia());

    await tela.clicar('Conferir de novo');
    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
    await tela.responder(CONFERENCIA, conferencia());

    await tela.responder(PESSOAS, []);
  });

  it('quando a conta perde o acesso entre uma leitura e outra, tira a lista sem pedi-la', async () => {
    const tela = await abrir(conferencia());
    expect(tela.raiz().querySelector('sel-pessoas-do-resultado')).not.toBeNull();

    await tela.clicar('Conferir de novo');
    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
    await tela.responder(CONFERENCIA, conferencia({ contaPodeVerPessoas: false }));

    expect(tela.raiz().querySelector('sel-pessoas-do-resultado')).toBeNull();
    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
  });

  it('tira os dados da tela quando a releitura já não os encontra', async () => {
    const tela = await abrir(conferencia());

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, { title: 'Não encontrado', status: 404 }, { status: 404 });

    expect(tela.texto()).toContain('Resultado não encontrado ou sem permissão nesta fase');
    expect(tela.raiz().querySelector('table')).toBeNull();
    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
  });

  it('se a releitura falha, mantém os dados e não relê as pessoas', async () => {
    const tela = await abrir(conferencia());

    await tela.clicar('Conferir de novo');
    const falha = { title: 'Indisponível', status: 500 };
    await tela.responder(CONFERENCIA, falha, { status: 500 });

    expect(linhas(tela)).toHaveLength(2);
    expect(tela.texto()).toContain('Não foi possível carregar');
    expect(tela.pedidos(PESSOAS)).toHaveLength(0);
  });
});
