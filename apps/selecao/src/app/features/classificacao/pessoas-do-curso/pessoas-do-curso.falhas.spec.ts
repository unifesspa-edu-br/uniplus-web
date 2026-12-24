import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pessoa } from './pessoas-do-calculo.testing';
import { CALCULO, PESSOAS, TelaDasPessoas } from './pessoas-do-curso.page.testing';

const PROBLEMA = { 'Content-Type': 'application/problem+json' };

describe('PessoasDoCursoPage, quando a consulta falha ou é recusada', () => {
  let tela: TelaDasPessoas;

  beforeEach(() => {
    tela = new TelaDasPessoas();
  });

  afterEach(() => tela.controller.verify());

  async function recusarAsPessoas(code: string): Promise<void> {
    await tela.abrir({ modalidade: 'AC' });
    await tela.responderCalculo({});
    tela
      .pedido()
      .flush(
        { type: 'about:blank', title: 'Recusa', status: 403, code, traceId: 't' },
        { status: 403, statusText: 'Forbidden', headers: PROBLEMA },
      );
    await tela.propagar();
  }

  it('diz que a conta não pode usar o filtro, sem lista nem paginação', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');

    await recusarAsPessoas('uniplus.authorization.forbidden');

    expect(tela.texto()).toContain('A sua conta não pode consultar as pessoas com este filtro.');
    expect(tela.host().querySelector('table')).toBeNull();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('pede o aceite do termo quando a recusa das pessoas é de aceite pendente', async () => {
    await recusarAsPessoas('uniplus.auth.aceite_do_termo_de_confidencialidade_pendente');

    expect(tela.pedirAceite).toHaveBeenCalledOnce();
  });

  async function falhar(url: string, status: number): Promise<void> {
    tela.controller
      .expectOne((r) => r.url === url)
      .flush(
        { type: 'about:blank', title: 'Falha', status, traceId: 't' },
        { status, statusText: 'Falha' },
      );
    await tela.propagar();
  }

  const botaoTentar = () => tela.botao('Tentar novamente');

  it.each([500, 503])(
    'na falha %s da lista oferece tentar de novo, e nunca diz que não há ninguém',
    async (status) => {
      await tela.abrir();
      await tela.responderCalculo();
      await falhar(PESSOAS, status);

      expect(tela.texto()).toContain('Não foi possível carregar as pessoas');
      expect(tela.texto()).not.toContain('Nenhuma pessoa com estes filtros.');
      botaoTentar()?.click();
      await tela.propagar();
      await tela.responder([pessoa()]);
      expect(tela.texto()).toContain('2027-000005');
    },
  );

  it('diz que o curso não foi encontrado, sem dizer que não há ninguém', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    await falhar(PESSOAS, 404);

    expect(tela.texto()).toContain('Curso não encontrado');
    expect(tela.texto()).not.toContain('Nenhuma pessoa com estes filtros.');
  });

  it('na falha do cálculo oferece tentar de novo, sem mostrar lista', async () => {
    await tela.abrir();
    await falhar(CALCULO, 500);
    tela.pedido().flush([]);
    await tela.propagar();

    expect(botaoTentar()).toBeDefined();
    expect(tela.texto()).not.toContain('Nenhuma pessoa com estes filtros.');
  });

  it('envia a situação desconhecida do endereço, e mostra a recusa da API', async () => {
    await tela.abrir({ situacao: 'QUALQUER' });
    await tela.responderCalculo();

    const { request } = tela.pedido();
    expect(request.params.get('situacao')).toBe('QUALQUER');
  });

  it('mostra os motivos da recusa da consulta', async () => {
    await tela.abrir({ situacao: 'QUALQUER' });
    await tela.responderCalculo();
    tela.pedido().flush(
      {
        type: 'about:blank',
        title: 'Recusa',
        status: 422,
        traceId: 't',
        detail: 'Situação que não existe.',
      },
      { status: 422, statusText: 'Recusa' },
    );
    await tela.propagar();

    expect(tela.texto()).toContain('Não é possível consultar as pessoas');
    expect(tela.texto()).not.toContain('Nenhuma pessoa com estes filtros.');
  });

  it('sai da recusa de um filtro que a conta não vê, pelo botão de limpar', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.abrir({ modalidade: 'AC' });
    await tela.responderCalculo({});
    await falhar(PESSOAS, 403);

    tela.botao('Limpar filtros')?.click();

    expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: {} }));
  });

  it('não leva ao endereço o filtro que a conta não vê', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.abrir({ modalidade: 'AC', remanejadas: 'true' });
    await tela.responderCalculo({});
    await falhar(PESSOAS, 403);

    tela.escolher('#pessoas-situacao', 'ELIMINADA');

    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { situacao: 'ELIMINADA', modalidade: undefined, remanejadas: undefined },
      }),
    );
  });

  it('sem resposta do servidor, oferece tentar de novo', async () => {
    await tela.abrir();
    await tela.responderCalculo();
    tela.pedido().error(new ProgressEvent('error'));
    await tela.propagar();

    expect(botaoTentar()).toBeDefined();
    expect(tela.texto()).not.toContain('Nenhuma pessoa com estes filtros.');
  });
});
