import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import {
  ACOES,
  BANCA,
  ENDERECO,
  RESUMO,
  URL_DA_BANCA,
  assentar,
  celulas,
  clicar,
  escolherChamada,
  montar,
  pedidoDaLista,
  pedidoDasSemSessao,
  pedidoDoResumo,
  preencher,
  recusar,
  responder,
  sessaoPorVideo,
  sessaoPresencial,
  texto,
} from './sessoes-da-banca.testing';

const PROXIMA = '<https://api.exemplo.invalid?cursor=segunda>; rel="next"';
const PAGINACAO = 'nav[aria-label="Paginação das sessões"]';

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

describe('agenda das sessões: conteúdo', () => {
  it('identifica apenas as sessões marcadas pelo Uni+, inclusive quando precisam remarcar', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial(), sessaoPorVideo({ marcadaPeloSistema: true })],
    });

    expect(celulas(montagem.tela, 'Data e horário de Belém')).toEqual([
      '03/02/2027, das 09:00 às 09:30',
      '04/02/2027, das 09:00 às 09:30Marcada pelo Uni+Precisa remarcar',
    ]);
  });

  it('permite mudar o horário de uma sessão marcada pelo Uni+', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial({ marcadaPeloSistema: true, acoes: ACOES })],
    });

    const botao = document.querySelector<HTMLButtonElement>('sel-acoes-da-sessao button');
    expect(botao?.textContent).toContain('Alterar');
    expect(botao?.getAttribute('aria-disabled')).not.toBe('true');
    await clicar(montagem.tela, 'Alterar');
    preencher(montagem.tela, 'Início', '2027-02-03T09:10');
    preencher(montagem.tela, 'Local', 'Sala 3');
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Salvar alteração', 'dialog[open]');
    const pedido = montagem.http.expectOne(`${URL_DA_BANCA}/sessoes/s1/alteracoes`);
    expect(pedido.request.body).toMatchObject({
      inicio: '2027-02-03T09:10:00-03:00',
      local: 'Sala 3',
    });
  });

  it('mostra cada sessão com o horário de Belém, a forma, a chamada e as inscrições', async () => {
    const montagem = await montar();
    await responder(montagem);

    expect(texto(montagem.tela)).toContain('Sessões — Banca de entrevista');
    expect(celulas(montagem.tela, 'Data e horário de Belém')).toEqual([
      '03/02/2027, das 09:00 às 09:30',
      '04/02/2027, das 09:00 às 09:30Precisa remarcar',
    ]);
    expect(celulas(montagem.tela, 'Chamada')).toEqual(['1', '2']);
    expect(celulas(montagem.tela, 'Forma')).toEqual(['Presencial', 'Videoconferência']);
    expect(celulas(montagem.tela, 'Inscrição')).toEqual([
      '20270000123 20270000456',
      '20270000789, Pessoa de Exemplo',
    ]);
    montagem.http.verify();
  });

  it('na lista de quem não tem sessão, mostra o nome junto do número, se vier', async () => {
    const montagem = await montar();
    await responder(montagem, {
      semSessao: [
        {
          convocacaoId: 'v4',
          chamadaId: 'c1',
          numeroInscricao: '20270000111',
          nome: 'Pessoa de Exemplo',
        },
        { convocacaoId: 'v5', chamadaId: 'c1', numeroInscricao: '20270000222' },
      ],
    });

    expect(texto(montagem.tela)).toContain('Marcar 20270000111, Pessoa de Exemplo');
    expect(texto(montagem.tela)).toContain('Marcar 20270000222');
  });

  it('mostra o local na presencial e, na videoconferência, os links já informados', async () => {
    const montagem = await montar();
    await responder(montagem);

    expect(celulas(montagem.tela, 'Local')).toEqual([
      'Sala 12 do bloco de teste',
      'Link da entrevista: informado',
    ]);
    expect(texto(montagem.tela)).not.toContain('http');
  });

  it('sem link informado, não acusa a falta nem oferece abrir a sala', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAbrirLinks: true }]);
    await responder(montagem, {
      sessoes: [sessaoPorVideo({ linkDaEntrevistaInformado: false })],
    });

    expect(celulas(montagem.tela, 'Local')).toEqual(['Videoconferência']);
    expect(texto(montagem.tela)).not.toContain('não informado');
    expect(texto(montagem.tela)).not.toContain('Abrir a sala');
  });

  it('oferece abrir as salas só a quem a API diz que pode', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAbrirLinks: true }]);
    await responder(montagem);

    expect(texto(montagem.tela)).toContain('Abrir a sala da entrevista');
    expect(texto(montagem.tela)).not.toContain('Abrir a sala da discussão');
  });

  it('não oferece abrir salas a quem não pode', async () => {
    const montagem = await montar();
    await responder(montagem);

    expect(texto(montagem.tela)).not.toContain('Abrir a sala');
  });

  it('a sessão sem participante diz que não há nenhum', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPresencial({ participantes: [] })] });

    expect(celulas(montagem.tela, 'Inscrição')).toEqual(['Sem participantes']);
  });

  it('diz a forma de cada chamada e, a quem agenda, o primeiro dia permitido', async () => {
    const montagem = await montar();
    await responder(montagem);

    expect(texto(montagem.tela)).toContain(
      'Chamada 1. Forma da sessão: Presencial. Primeiro dia em que se pode agendar: 03/02/2027.',
    );
    expect(texto(montagem.tela)).toContain('Chamada 2. Forma da sessão: Videoconferência.');
  });

  it('não mostra o primeiro dia permitido a quem não agenda', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, podeAgendar: false }]);
    await responder(montagem);

    expect(texto(montagem.tela)).toContain('Forma da sessão: Presencial.');
    expect(texto(montagem.tela)).not.toContain('Primeiro dia');
  });

  it('avisa que na chamada sem forma declarada não se agendam sessões', async () => {
    const montagem = await montar();
    await responder(montagem, {
      resumo: {
        chamadas: [{ id: 'c1', numero: 1, primeiroDiaPermitido: '2027-02-03', motivosDaFalta: [] }],
      },
    });

    expect(texto(montagem.tela)).toContain(
      'Chamada 1. A forma da sessão não está declarada nesta chamada',
    );
  });
});

describe('agenda das sessões: chamada no endereço', () => {
  it('abre filtrada pela chamada de ?chamada=', async () => {
    const montagem = await montar(`${ENDERECO}?chamada=c2`);

    const lista = pedidoDaLista(montagem.http);

    expect(lista.request.params.get('chamadaId')).toBe('c2');
    lista.flush([sessaoPorVideo()]);
    pedidoDoResumo(montagem.http).flush(RESUMO);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).not.toContain('Chamada 1. Forma');
  });

  it('escolher a chamada grava no endereço e lê as sessões dela', async () => {
    const montagem = await montar();
    await responder(montagem);

    await escolherChamada(montagem.tela, 'c2');

    expect(TestBed.inject(Router).url).toBe(`${ENDERECO}?chamada=c2`);
    expect(pedidoDaLista(montagem.http).request.params.get('chamadaId')).toBe('c2');
    expect(pedidoDasSemSessao(montagem.http).request.params.get('chamadaId')).toBe('c2');
    montagem.http.expectNone(() => true);
  });

  it('a lista vazia sem filtro não oferece limpar', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [] });

    expect(texto(montagem.tela)).toContain('Nenhuma sessão agendada');
    expect(texto(montagem.tela)).not.toContain('Limpar filtro');
  });

  it('a lista vazia de uma chamada permite limpar o filtro', async () => {
    const montagem = await montar(`${ENDERECO}?chamada=c2`);
    await responder(montagem, { sessoes: [] });
    expect(texto(montagem.tela)).toContain('Nenhuma sessão nesta chamada');

    await clicar(montagem.tela, 'Limpar filtro');

    expect(TestBed.inject(Router).url).toBe(ENDERECO);
    expect(pedidoDaLista(montagem.http).request.params.has('chamadaId')).toBe(false);
  });
});

describe('agenda das sessões: troca de banca', () => {
  it('tira os dados da banca anterior antes de ler a nova', async () => {
    const outra = { ...BANCA, bancaId: 'b2', nome: 'Outra banca' };
    const montagem = await montar(ENDERECO, [BANCA, outra]);
    await responder(montagem);

    await montagem.tela.navigateByUrl(ENDERECO.replace('/bancas/b/', '/bancas/b2/'));
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain('Sessões — Outra banca');
    expect(texto(montagem.tela)).not.toContain('20270000123');
    expect(texto(montagem.tela)).not.toContain('Chamada 1. Forma');
    montagem.http.expectOne((req) => req.url.endsWith('/bancas/b2/sessoes'));
    montagem.http.expectOne((req) => req.url.endsWith('/bancas/b2/resumo-das-sessoes'));
  });
});

describe('agenda das sessões: paginação', () => {
  it('a página seguinte usa o cursor do cabeçalho Link', async () => {
    const montagem = await montar();
    await responder(montagem, { link: PROXIMA });

    await clicar(montagem.tela, 'Próximo', PAGINACAO);

    const { params } = pedidoDaLista(montagem.http).request;
    expect([params.get('cursor'), params.get('direction')]).toEqual(['segunda', 'next']);
  });

  it('marca a paginação como ocupada enquanto a página é lida', async () => {
    const montagem = await montar();
    await responder(montagem, { link: PROXIMA });

    await clicar(montagem.tela, 'Próximo', PAGINACAO);

    const proximo = Array.from(document.querySelectorAll(`${PAGINACAO} button`)).find(
      (botao) => botao.textContent?.trim() === 'Próximo',
    );
    expect(proximo?.getAttribute('aria-disabled')).toBe('true');
  });

  it('com o cursor vencido, recomeça da primeira página e avisa', async () => {
    const montagem = await montar();
    await responder(montagem, { link: PROXIMA });
    await clicar(montagem.tela, 'Próximo', PAGINACAO);

    recusar(pedidoDaLista(montagem.http), 410, { code: 'uniplus.cursor.expirado' });
    await assentar(montagem.tela);

    expect(pedidoDaLista(montagem.http).request.params.has('cursor')).toBe(false);
    expect(texto(montagem.tela)).toContain('A lista voltou à primeira página');
  });
});

describe('agenda das sessões: acesso', () => {
  it('não lê nada da banca que não está entre as que têm sessões para a pessoa', async () => {
    const montagem = await montar(ENDERECO, [{ ...BANCA, bancaId: 'outra' }]);

    expect(texto(montagem.tela)).toContain('Não foi possível abrir esta banca');
    expect(texto(montagem.tela)).not.toContain('Banca de entrevista');
    montagem.http.expectNone(() => true);
  });

  it.each([
    [403, {}, 'Você não tem permissão para ver as sessões desta banca.'],
    [
      403,
      { code: 'uniplus.auth.impedido_por_inscricao_no_processo' },
      'Quem tem inscrição no processo seletivo não atua nas bancas dele.',
    ],
    [404, {}, 'Ela não foi encontrada ou você não tem acesso a ela.'],
  ])('a recusa %i da lista tira os dados da tela', async (status, corpo, mensagem) => {
    const montagem = await montar();
    await responder(montagem, { link: PROXIMA });
    await clicar(montagem.tela, 'Próximo', PAGINACAO);

    recusar(pedidoDaLista(montagem.http), status, corpo);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain(mensagem);
    expect(texto(montagem.tela)).not.toContain('20270000123');
    expect(texto(montagem.tela)).not.toContain('Banca de entrevista');
  });

  it('a recusa 404 do resumo também tira as sessões da tela', async () => {
    const montagem = await montar();
    pedidoDaLista(montagem.http).flush([sessaoPresencial()]);
    recusar(pedidoDoResumo(montagem.http), 404);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain('Não foi possível abrir esta banca');
    expect(texto(montagem.tela)).not.toContain('20270000123');
  });

  it('sem confirmar o acesso, oferece tentar de novo', async () => {
    const montagem = await montar(ENDERECO, []);
    const servico = TestBed.inject(CapacidadesNaBancaDoProcesso);
    const ler = vi
      .spyOn(servico, 'ler')
      .mockResolvedValue({ estado: 'indisponivel', mensagem: '' });
    await montagem.tela.navigateByUrl(ENDERECO.replace('/bancas/b/', '/bancas/outra/'));
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('Não foi possível verificar o acesso');
    ler.mockClear();

    await clicar(montagem.tela, 'Tentar de novo');

    expect(ler).toHaveBeenCalledWith('p', true);
  });
});

describe('agenda das sessões: falha de leitura', () => {
  it('a lista indisponível diz o motivo e a nova tentativa traz as sessões', async () => {
    const montagem = await montar();
    recusar(pedidoDaLista(montagem.http), 503, { title: 'Serviço indisponível no momento.' });
    pedidoDoResumo(montagem.http).flush(RESUMO);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('Não foi possível carregar as sessões');
    expect(texto(montagem.tela)).toContain('Serviço indisponível no momento.');

    await clicar(montagem.tela, 'Tentar novamente');
    pedidoDaLista(montagem.http).flush([sessaoPresencial()]);
    await assentar(montagem.tela);

    expect(celulas(montagem.tela, 'Forma')).toEqual(['Presencial']);
  });

  it('sem o resumo, mostra as sessões sem o número da chamada e deixa relê-lo', async () => {
    const montagem = await montar();
    pedidoDaLista(montagem.http).flush([sessaoPresencial()]);
    recusar(pedidoDoResumo(montagem.http), 503);
    await assentar(montagem.tela);
    expect(celulas(montagem.tela, 'Chamada')).toEqual(['Não informada']);
    expect(texto(montagem.tela)).toContain('Não foi possível carregar as chamadas da banca');

    await clicar(montagem.tela, 'Tentar novamente');
    pedidoDoResumo(montagem.http).flush(RESUMO);
    await assentar(montagem.tela);

    expect(celulas(montagem.tela, 'Chamada')).toEqual(['1']);
  });
});
