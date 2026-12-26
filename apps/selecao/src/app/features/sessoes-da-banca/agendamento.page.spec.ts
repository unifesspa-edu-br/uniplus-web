import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  BANCA,
  ENDERECO,
  SEM_SESSAO,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  pedidoDasSemSessao,
  pedidoDoResumo,
  preencher,
  recusar,
  responder,
  responderReleitura,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const GRAVADA = { id: 's9', versaoDaSessao: 1 };
const DIALOGO = 'dialog[open]';

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrirAgendamento(numero = '20270000111'): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem);
  await marcar(montagem.tela, numero);
  await clicar(montagem.tela, 'Agendar sessão');
  return montagem;
}

function preencherPresencial({ tela }: Montagem): void {
  preencher(tela, 'Início', '2027-02-03T09:00');
  preencher(tela, 'Término', '2027-02-03T09:30');
  preencher(tela, 'Local', ' Sala 2 ');
}

async function enviar(montagem: Montagem): Promise<void> {
  await clicar(montagem.tela, 'Agendar sessão', DIALOGO);
}

function pedidoDeAgendar({ http }: Montagem) {
  return http.expectOne((req) => req.method === 'POST' && req.url === `${URL_DA_BANCA}/sessoes`);
}

function botao(rotulo: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll('button')).find(
    (candidato) => candidato.textContent?.trim().split(',')[0] === rotulo,
  );
}

describe('agenda das sessões: quem ainda não tem sessão', () => {
  it('lista as pessoas para quem agenda, com a chamada de cada uma', async () => {
    const montagem = await montar();
    await responder(montagem);

    expect(texto(montagem.tela)).toContain('Pessoas sem sessão');
    expect(texto(montagem.tela)).toContain('Marcar 20270000333');
  });

  it('informa quando a primeira página não tem pessoas sem sessão', async () => {
    const montagem = await montar();
    await responder(montagem, { semSessao: [] });

    expect(texto(montagem.tela)).toContain('Ninguém sem sessão');
    expect(texto(montagem.tela)).not.toContain('Esta página ficou sem pessoas');
  });

  it('não lê nem mostra essa lista a quem não agenda', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAgendar: false }]);
    await responder(montagem);

    expect(texto(montagem.tela)).not.toContain('Pessoas sem sessão');
    montagem.http.verify();
  });

  it.each([
    [[], 'Marque quem vai participar da sessão.'],
    [['20270000111', '20270000333'], 'Marque só pessoas da mesma chamada.'],
  ])('com %o marcadas, diz por que não se agenda', async (numeros, motivo) => {
    const montagem = await montar();
    await responder(montagem);

    for (const numero of numeros) await marcar(montagem.tela, numero);
    await clicar(montagem.tela, 'Agendar sessão');

    expect(botao('Agendar sessão')?.getAttribute('aria-disabled')).toBe('true');
    expect(texto(montagem.tela)).toContain(motivo);
    expect(document.querySelector(DIALOGO)).toBeNull();
  });
});

describe('agenda das sessões: agendar', () => {
  it('envia o período com fuso, o local e as convocações, sob chave de idempotência', async () => {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await enviar(montagem);

    const { request } = pedidoDeAgendar(montagem);

    expect(request.body).toEqual({
      chamadaId: 'c1',
      inicio: '2027-02-03T09:00:00-03:00',
      termino: '2027-02-03T09:30:00-03:00',
      local: 'Sala 2',
      participantes: [{ convocacaoId: 'v4' }],
    });
    expect(request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
  });

  it('não envia sem início, término e local, e diz o que falta', async () => {
    const montagem = await abrirAgendamento();

    await enviar(montagem);

    expect(texto(montagem.tela)).toContain('Informe o início.');
    expect(texto(montagem.tela)).toContain('Informe o local.');
    montagem.http.expectNone((req) => req.method === 'POST');
  });

  it('na videoconferência pede os links e omite o que ficou em branco', async () => {
    const montagem = await abrirAgendamento('20270000333');
    preencher(montagem.tela, 'Início', '2027-02-03T09:00');
    preencher(montagem.tela, 'Término', '2027-02-03T09:30');
    preencher(montagem.tela, 'Link da entrevista', 'https://sala.exemplo.invalid/a');
    await enviar(montagem);

    const { body } = pedidoDeAgendar(montagem).request;

    expect(body).toMatchObject({ linkDaEntrevista: 'https://sala.exemplo.invalid/a' });
    expect(Object.keys(body as object)).not.toContain('linkDaDiscussao');
    expect(Object.keys(body as object)).not.toContain('local');
  });

  it('depois de gravar, avisa, relê as listas e leva o foco à próxima pessoa', async () => {
    const montagem = await abrirAgendamento();
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    preencherPresencial(montagem);
    await enviar(montagem);

    pedidoDeAgendar(montagem).flush(GRAVADA);
    await assentar(montagem.tela);
    await responderReleitura(montagem, { semSessao: [SEM_SESSAO[1]] });

    expect(aviso).toHaveBeenCalledWith('Sessão agendada');
    expect(texto(montagem.tela)).toContain('Nenhuma pessoa marcada');
    expect(document.activeElement?.closest('label')?.textContent).toContain('20270000222');
  });

  it('permite voltar à primeira página quando a segunda fica sem pessoas', async () => {
    const montagem = await montar();
    pedidoDasSemSessao(montagem.http).flush([SEM_SESSAO[0]], {
      headers: { Link: '<https://api.exemplo.invalid?cursor=segunda>; rel="next"' },
    });
    await responder(montagem);
    await clicar(montagem.tela, 'Próximo', 'nav[aria-label="Paginação das pessoas sem sessão"]');
    const segunda = pedidoDasSemSessao(montagem.http);
    expect(segunda.request.params.get('cursor')).toBe('segunda');
    segunda.flush([SEM_SESSAO[1]]);
    await assentar(montagem.tela);
    await marcar(montagem.tela, '20270000222');
    await clicar(montagem.tela, 'Agendar sessão');
    preencherPresencial(montagem);
    await enviar(montagem);
    pedidoDeAgendar(montagem).flush(GRAVADA);
    await assentar(montagem.tela);
    const releitura = pedidoDasSemSessao(montagem.http);
    expect(releitura.request.params.get('cursor')).toBe('segunda');
    releitura.flush([]);
    await responderReleitura(montagem);
    expect(texto(montagem.tela)).toContain('Esta página ficou sem pessoas');
    expect(texto(montagem.tela)).not.toContain('Ninguém sem sessão');
    await clicar(montagem.tela, 'Voltar à primeira página');
    expect(document.activeElement?.id).toBe('sessoes-sem-sessao');
    const primeira = pedidoDasSemSessao(montagem.http);
    expect(primeira.request.params.has('cursor')).toBe(false);
    primeira.flush([SEM_SESSAO[0]]);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('20270000111');
  });
});

describe('agenda das sessões: depois da primeira gravação', () => {
  it('a sessão seguinte mantém data e local, e os links começam vazios', async () => {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await enviar(montagem);
    pedidoDeAgendar(montagem).flush(GRAVADA);
    await assentar(montagem.tela);
    await responderReleitura(montagem);

    await marcar(montagem.tela, '20270000222');
    await clicar(montagem.tela, 'Agendar sessão');
    await enviar(montagem);

    expect(pedidoDeAgendar(montagem).request.body).toMatchObject({
      inicio: '2027-02-03T09:00:00-03:00',
      local: 'Sala 2',
    });
  });
});

describe('agenda das sessões: recusa do agendamento', () => {
  async function recusado(status: number, corpo: object): Promise<Montagem> {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await enviar(montagem);
    recusar(pedidoDeAgendar(montagem), status, corpo);
    await assentar(montagem.tela);
    return montagem;
  }

  it('mostra cada causa no campo e na pessoa que o servidor apontou', async () => {
    const errors = [
      { field: 'inicio', code: 'a', message: 'O início é anterior ao dia permitido.' },
      { field: 'participantes[0].convocacaoId', code: 'b', message: 'Não é desta chamada.' },
      { field: 'participantes', code: 'c', message: 'Esta sala já é de outra pessoa.' },
    ];

    await recusado(422, { errors });

    const dialogo = document.querySelector(DIALOGO);
    expect(dialogo?.querySelector('[aria-invalid="true"]')).not.toBeNull();
    expect(dialogo?.querySelector('sel-pessoas-do-envio')?.textContent).toContain(
      'Não é desta chamada.',
    );
    expect(dialogo?.querySelector('sel-pessoas-do-envio')?.textContent).toContain(
      'Esta sala já é de outra pessoa.',
    );
  });

  it('a recusa que manda reler desmarca quem a releitura pode não trazer mais', async () => {
    const montagem = await recusado(409, {});
    await responderReleitura(montagem, { semSessao: [SEM_SESSAO[1]] });

    expect(texto(montagem.tela)).toContain('Nenhuma pessoa marcada');
    expect(document.querySelector(DIALOGO)).not.toBeNull();
  });

  it('com o resumo ainda em leitura, outra recusa o pede de novo', async () => {
    const montagem = await recusado(409, {});
    const emCurso = pedidoDoResumo(montagem.http);
    await enviar(montagem);
    recusar(pedidoDeAgendar(montagem), 409);
    await assentar(montagem.tela);

    expect(emCurso.cancelled).toBe(true);
    expect(pedidoDoResumo(montagem.http).cancelled).toBe(false);
  });

  it('quando a participação mudou, fecha, avisa e relê as listas', async () => {
    const montagem = await recusado(409, {
      code: 'uniplus.selecao.sessao_da_banca.participacao_mudou',
    });
    await responderReleitura(montagem);

    expect(texto(montagem.tela)).toContain('Outra pessoa mudou a sessão');
    expect(document.querySelector(DIALOGO)).toBeNull();
    expect(texto(montagem.tela)).toContain('Nenhuma pessoa marcada');
  });

  it('sem resposta, repete o mesmo envio com a mesma chave', async () => {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await enviar(montagem);
    const primeiro = pedidoDeAgendar(montagem);
    recusar(primeiro, 503);
    await assentar(montagem.tela);

    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    const segundo = pedidoDeAgendar(montagem).request;

    expect(segundo.body).toEqual(primeiro.request.body);
    expect(segundo.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
  });
});

describe('agenda das sessões: incluir numa sessão', () => {
  async function comSessao(acoes = ACOES): Promise<Montagem> {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPresencial({ versaoDaSessao: 3, acoes })] });
    await marcar(montagem.tela, '20270000111');
    return montagem;
  }

  it('mostra o motivo que a API deu quando a sessão não aceita inclusão', async () => {
    const motivo = 'Esta sala já é de outra pessoa.';
    const montagem = await comSessao({
      ...ACOES,
      incluirParticipantes: { permitida: false, motivo } as { permitida: boolean },
    });

    await clicar(montagem.tela, 'Incluir pessoas');

    expect(texto(montagem.tela)).toContain(motivo);
    expect(document.querySelector(DIALOGO)).toBeNull();
  });

  it('envia as convocações com a versão da sessão no If-Match', async () => {
    const montagem = await comSessao();
    await clicar(montagem.tela, 'Incluir pessoas');
    await clicar(montagem.tela, 'Incluir', DIALOGO);

    const { request } = pedidoDasParticipacoes(montagem);

    expect(request.headers.get('If-Match')).toBe('"3"');
    expect(request.body).toEqual({ participantes: [{ convocacaoId: 'v4' }] });
  });

  it('com a versão vencida, avisa que outra pessoa mudou e relê', async () => {
    const montagem = await comSessao();
    await clicar(montagem.tela, 'Incluir pessoas');
    await clicar(montagem.tela, 'Incluir', DIALOGO);

    recusar(pedidoDasParticipacoes(montagem), 412);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain('Outra pessoa mudou a sessão');
    pedidoDasSemSessao(montagem.http);
  });
});

function pedidoDasParticipacoes({ http }: Montagem) {
  return http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/s1/participantes`);
}
