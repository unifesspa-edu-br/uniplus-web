import { signal } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RevisoesApi, type ItemDaRevisaoDto } from '@uniplus/shared-data/autorizacao';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  duasCausasDoCampo,
} from '../../../shared/formulario/recusas.testing';
import { EscritaDoPerfil } from '../versoes/escrita-do-perfil';
import { LeituraDosPerfis } from '../versoes/leitura-dos-perfis';
import { DecisaoDoItem } from './decisao-do-item';

const CAUSAS = [...duasCausasDoCampo('motivo'), ...CAUSAS_SEM_LUGAR_NA_TELA];
const PROBLEMA = { type: 'x', title: 'Falha', code: 'uniplus.erro', traceId: 't', errors: CAUSAS };
const ITEM = { id: 'i1' } as ItemDaRevisaoDto;

/** A recusa da API com o status dado e todas as causas. */
const recusaCom = (status: number) =>
  of(apiFailure({ ...PROBLEMA, status }, status, new HttpHeaders()));

describe('DecisaoDoItem', () => {
  const api = { confirmar: vi.fn(), revogar: vi.fn() };
  const notificacoes = { success: vi.fn(), errorFromProblem: vi.fn() };
  const leitura = { carregando: signal(false), mensagemDeErro: signal(null), recarregar: vi.fn() };
  let decisao: DecisaoDoItem;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        DecisaoDoItem,
        EscritaDoPerfil,
        { provide: LeituraDosPerfis, useValue: leitura },
        { provide: RevisoesApi, useValue: api },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    decisao = TestBed.inject(DecisaoDoItem);
  });

  it('na recusa abaixo de 500 com o diálogo fechado, mostra o título no aviso, sem notificar', async () => {
    api.confirmar.mockReturnValue(recusaCom(422));

    await decisao.confirmar('r1', ITEM);

    expect(decisao.aviso()).toEqual({
      titulo: 'Não foi possível decidir o item',
      texto: 'Falha',
    });
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });

  it('no diálogo, mantém a recusa no campo e mostra o título da API no alerta', async () => {
    api.revogar.mockReturnValue(recusaCom(422));
    decisao.abrirRevogacao(ITEM);
    decisao.motivo.setValue('Motivo da revogação');

    await decisao.revogar('r1');

    expect(decisao.motivo.hasError('backend')).toBe(true);
    expect(decisao.erroDaRevogacao()).toBe('Falha');
  });

  it('na falha do servidor, tira a revisão da tela com o título e notifica', async () => {
    api.confirmar.mockReturnValue(recusaCom(503));

    await decisao.confirmar('r1', ITEM);

    expect(decisao.falha()).toEqual({
      titulo: 'Não foi possível concluir a decisão',
      texto: 'Falha',
    });
    expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(1);
  });

  it('sem resposta, o título não afirma que a decisão falhou', async () => {
    const semResposta = {
      ...PROBLEMA,
      status: 0,
      code: 'uniplus.client.network_error',
      errors: [],
    };
    api.confirmar.mockReturnValue(of(apiFailure(semResposta, 0, new HttpHeaders())));

    await decisao.confirmar('r1', ITEM);

    expect(decisao.falha()).toEqual({
      titulo: 'Sem resposta do servidor',
      texto: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    });
  });

  it.each(['confirmar', 'revogar'] as const)(
    'quando %s estoura uma exceção, o título não afirma que a decisão falhou',
    async (acao) => {
      api[acao].mockImplementation(() => {
        throw new Error('falha inesperada');
      });
      decisao.abrirRevogacao(ITEM);
      decisao.motivo.setValue('Motivo da revogação');

      await (acao === 'confirmar' ? decisao.confirmar('r1', ITEM) : decisao.revogar('r1'));

      expect(decisao.falha()?.titulo).toBe('Sem resposta do servidor');
    },
  );
});
