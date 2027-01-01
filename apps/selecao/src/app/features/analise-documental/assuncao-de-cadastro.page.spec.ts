import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  URL_DA_BANCA,
  abrir,
  abrirCom,
  abrirComCorpos,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  motivoDo,
  pedidoDaLista,
  pedidoDeAssuncao,
  pedidoDoResumo,
  recusar,
  responder,
  responderReexamesVazios,
  resumo,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';

const SEM_REDE = new ProgressEvent('error');

describe('AnaliseDocumentalPage — assumir', () => {
  let montagem: Montagem;
  let http: HttpTestingController;

  beforeEach(() => {
    montagem = montar();
    http = montagem.http;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
    http.verify();
  });

  const assumir = (fixture: Fixture, indice = 0): HTMLButtonElement =>
    botoes(fixture, 'Assumir')[indice];
  const chaveDe = (pedido: ReturnType<typeof pedidoDeAssuncao>): string | null =>
    pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN);

  async function conferirIndisponivel(fixture: Fixture, motivo: string): Promise<void> {
    expect(assumir(fixture).getAttribute('aria-disabled')).toBe('true');
    expect(motivoDo(assumir(fixture))).toContain(motivo);
    await clicar(fixture, 'Assumir');
    http.expectNone((req) => req.method === 'POST');
  }

  it.each([
    ['antes do dia do início', '2027-01-09T15:00:00Z'],
    ['na véspera, depois das 21h em Belém', '2027-01-11T00:30:00Z'],
  ])('%s, diz em que dia a análise começa e não envia', async (_quando, agora) => {
    vi.setSystemTime(new Date(agora));
    const fixture = await abrirCom(http, [cadastro()], resumo({ permiteAssumir: false }));

    await conferirIndisponivel(
      fixture,
      'A análise dos cadastros desta chamada ainda não começou. Ela começa em 11/01/2027.',
    );
    expect(motivoDo(assumir(fixture))).not.toContain('quem avalia não escolhe');
  });

  it('segue o que a API permite, mesmo que o relógio da máquina esteja atrasado', async () => {
    vi.setSystemTime(new Date('2027-01-10T15:00:00Z'));
    const fixture = await abrirCom(http, [cadastro()]);

    expect(assumir(fixture).hasAttribute('aria-disabled')).toBe(false);
  });

  it.each([
    ['no próprio dia do início', { analiseComecaEm: '2027-01-11' }, '2027-01-11T03:00:00Z'],
    ['depois do dia do início', { analiseComecaEm: '2027-01-11' }, '2027-01-12T15:00:00Z'],
    ['sem data de início', { analiseComecaEm: null }, '2027-01-12T15:00:00Z'],
  ])('%s, a recusa é da forma da banca', async (_quando, chamada, agora) => {
    vi.setSystemTime(new Date(agora));
    const regras = resumo({ ...chamada, permiteAssumir: false });
    const fixture = await abrirCom(http, [cadastro()], regras);

    await conferirIndisponivel(fixture, 'quem avalia não escolhe os cadastros');
  });

  it('com a data de início omitida, não supõe o motivo', async () => {
    const regras = resumo({ analiseComecaEm: undefined, permiteAssumir: false });
    const fixture = await abrirCom(http, [cadastro()], regras);

    await conferirIndisponivel(fixture, 'ainda não podem ser assumidos');
  });

  it('com o limite de cadastros em análise atingido, não envia', async () => {
    const fixture = await abrirCom(http, [cadastro()], resumo({ limite: 2 }, 2));

    await conferirIndisponivel(fixture, 'fica com no máximo 2 cadastros em análise');
  });

  it('mostra juntos todos os motivos que impedem assumir', async () => {
    const regras = resumo({ analiseComecaEm: '2027-02-01', permiteAssumir: false, limite: 1 }, 1);
    const fixture = await abrirCom(http, [cadastro()], regras);

    const motivo = motivoDo(assumir(fixture));
    expect(motivo).toMatch(/começa em 01\/02\/2027.*no máximo 1 cadastro /);
  });

  it('sem as regras da banca, não envia e oferece lê-las de novo', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).flush([cadastro()]);
    recusar(pedidoDoResumo(http), 500, {});
    responderReexamesVazios(http);
    await assentar(fixture);

    await conferirIndisponivel(fixture, 'As regras desta chamada não estão carregadas');
    expect(texto(fixture)).toContain('Não foi possível carregar as regras da banca');
  });

  it('assumido: anuncia, relê a lista e o resumo e põe o foco no aviso', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    const pedido = pedidoDeAssuncao(http);
    expect(pedido.request.url).toBe(`${URL_DA_BANCA}/avaliacoes/a1/assuncao`);
    expect(chaveDe(pedido)).toBeTruthy();

    pedido.flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responder(fixture, http, [
      cadastro({ situacao: SituacaoDoCadastroCodigo.EM_ANALISE, atribuidaAMim: true }),
    ]);

    const anuncio = fixture.nativeElement.querySelector('ui-regiao-de-aviso');
    expect(anuncio.textContent).toContain(
      'Cadastro assumido: inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1. Ele está com você.',
    );
    expect(document.activeElement?.textContent).toContain('Cadastro assumido');
  });

  it('quem foi para outro controle durante o envio não perde o foco', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    assumir(fixture).focus();
    await clicar(fixture, 'Assumir');
    const filtro = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    filtro.focus();

    pedidoDeAssuncao(http).flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responder(fixture, http, []);

    expect(document.activeElement).toBe(filtro);
  });

  it.each([
    [{ id: 'c1', numero: 1 }, 'Ampla concorrência, chamada 1'],
    [{ id: 'c1' }, 'Ampla concorrência'],
  ])(
    'a confirmação cita a pessoa, a modalidade e a chamada: %o',
    async (chamada, modalidadeEChamada) => {
      const dois = [cadastro(), cadastro({ avaliacaoId: 'a2' })].map((c) => ({ ...c, chamada }));
      const fixture = await abrirComCorpos(http, dois, resumo());
      await clicar(fixture, 'Assumir', 1);

      pedidoDeAssuncao(http).flush({}, { status: 201, statusText: 'Created' });
      await assentar(fixture);
      await responder(fixture, http, []);

      expect(texto(fixture)).toContain(
        `Cadastro assumido: inscrição 2027000002, Pessoa Candidata 2, ${modalidadeEChamada}. Ele está com você.`,
      );
    },
  );

  it('com a lista e as regras ainda em leitura quando a resposta chega, lê as duas de novo', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    const envio = pedidoDeAssuncao(http);
    await clicar(fixture, 'Atualizar lista');
    const listaAnterior = pedidoDaLista(http);
    const resumoAnterior = pedidoDoResumo(http);

    envio.flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(listaAnterior.cancelled).toBe(true);
    expect(resumoAnterior.cancelled).toBe(true);
    await responder(fixture, http, []);
  });

  it('o duplo clique envia um pedido só, e os botões explicam a espera', async () => {
    const fixture = await abrirCom(http, [cadastro(), cadastro({ avaliacaoId: 'a2' })]);
    assumir(fixture).click();
    assumir(fixture).click();
    assumir(fixture, 1).click();
    await assentar(fixture);

    expect(motivoDo(assumir(fixture, 1))).toBe('Aguarde o envio anterior terminar.');
    pedidoDeAssuncao(http).flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responder(fixture, http, []);
  });

  async function enviarSemResposta(fixture: Fixture): Promise<string | null> {
    await clicar(fixture, 'Assumir');
    const pedido = pedidoDeAssuncao(http);
    const chave = chaveDe(pedido);
    pedido.error(SEM_REDE);
    await assentar(fixture);
    return chave;
  }

  it('sem resposta, segura os outros cadastros e repete com a mesma chave, mesmo no limite', async () => {
    const dois = [cadastro(), cadastro({ avaliacaoId: 'a2' })];
    const fixture = await abrirCom(http, dois, resumo({ limite: 1 }));
    const chave = await enviarSemResposta(fixture);
    expect(texto(fixture)).toContain(
      'Este é o envio anterior, sem confirmação (inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1).',
    );
    expect(motivoDo(assumir(fixture, 1))).toContain('Há um envio sem confirmação.');
    await clicar(fixture, 'Atualizar lista');
    await responder(fixture, http, dois, resumo({ limite: 1 }, 1));

    await clicar(fixture, 'Repetir envio');
    const repetido = pedidoDeAssuncao(http);
    expect(chaveDe(repetido)).toBe(chave);
    repetido.flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);
    await responder(fixture, http, []);

    expect(botoes(fixture, 'Repetir envio')).toHaveLength(0);
  });

  it('cadastro já atribuído: explica, relê a lista e não deixa o foco no corpo', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    recusar(pedidoDeAssuncao(http), 409, { code: 'uniplus.selecao.avaliacao.ja_atribuida' });
    await assentar(fixture);
    expect(texto(fixture)).not.toContain('A lista foi atualizada.');
    await responder(fixture, http, []);

    expect(texto(fixture)).toContain('Este cadastro já está com uma pessoa avaliadora.');
    expect(texto(fixture)).toContain('A lista foi atualizada.');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.textContent).toContain('Este cadastro já está');
  });

  it('análise ainda não começada: mostra o texto do servidor, com a data', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    const code = 'uniplus.selecao.avaliacao.envio_em_andamento';
    const detail = 'A análise desta chamada começa em 20/02/2027.';

    recusar(pedidoDeAssuncao(http), 409, { code, detail });
    await assentar(fixture);
    await responder(fixture, http, [cadastro()]);

    expect(texto(fixture)).toContain(detail);
  });

  it('mostra todas as recusas da API, inclusive as de errors[]', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    const errors = [
      { code: 'uniplus.selecao.avaliacao.periodo_de_envio_aberto', message: 'Prazo aberto.' },
      { code: 'uniplus.selecao.banca.nao_permite_assumir', message: 'Banca sem escolha.' },
      { code: 'uniplus.selecao.avaliacao.limite_atingido', message: 'Limite atingido.' },
    ];
    const [{ code }] = errors;
    recusar(pedidoDeAssuncao(http), 422, { code, detail: 'Prazo aberto.', errors });
    await assentar(fixture);
    await responder(fixture, http, [cadastro()]);

    expect(texto(fixture)).toContain('Prazo aberto.');
    expect(texto(fixture)).toContain('Limite atingido.');
    // Desta recusa a tela diz o que fazer conforme quem lê, no lugar do texto da API.
    expect(texto(fixture)).toContain(
      'Nesta banca quem avalia não escolhe os cadastros. Peça a atribuição à presidência.',
    );
    expect(texto(fixture)).not.toContain('Banca sem escolha.');
  });

  it('a quem conduz a banca, a recusa da escolha manda atribuir, e não pedir', async () => {
    const fixture = await abrirCom(http, [cadastro()], { ...resumo(), podeConduzir: true });
    await clicar(fixture, 'Assumir');
    const codigo = 'uniplus.selecao.banca.nao_permite_assumir';
    recusar(pedidoDeAssuncao(http), 422, { code: codigo, detail: 'Banca sem escolha.' });
    await assentar(fixture);
    await responder(fixture, http, [cadastro()], { ...resumo(), podeConduzir: true });

    expect(texto(fixture)).toContain(
      'Nesta banca quem avalia não escolhe os cadastros. Você pode atribuir este cadastro na lista de cadastros da banca.',
    );
    expect(texto(fixture)).not.toContain('Peça a atribuição à presidência.');
  });

  it('ao trocar de banca, a resposta do envio anterior é ignorada', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await clicar(fixture, 'Assumir');
    const pedido = pedidoDeAssuncao(http);
    montagem.trocarDeBanca('outra');
    await assentar(fixture);

    pedido.flush({}, { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(texto(fixture)).not.toContain('Cadastro assumido');
    expect(texto(fixture)).toContain('Não foi possível abrir esta banca');
  });
});
