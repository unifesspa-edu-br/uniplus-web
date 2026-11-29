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
import { provideMensagensDeAcesso } from '../mensagens-de-acesso';
import { EscritaDoPerfil } from '../versoes/escrita-do-perfil';
import { LeituraDosPerfis } from '../versoes/leitura-dos-perfis';
import { DecisaoDoItem } from './decisao-do-item';

const CAUSAS = [...duasCausasDoCampo('motivo'), ...CAUSAS_SEM_LUGAR_NA_TELA];
const PROBLEMA = { type: 'x', title: 'Falha', code: 'uniplus.erro', traceId: 't', errors: CAUSAS };
const TODAS_AS_CAUSAS =
  'Primeira recusa do campo. Segunda recusa do campo. Item inválido. Campo desconhecido inválido. A operação está bloqueada.';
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
        provideMensagensDeAcesso(),
        DecisaoDoItem,
        EscritaDoPerfil,
        { provide: LeituraDosPerfis, useValue: leitura },
        { provide: RevisoesApi, useValue: api },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    decisao = TestBed.inject(DecisaoDoItem);
  });

  it('na recusa abaixo de 500 com o diálogo fechado, mostra todas as causas no aviso, sem notificar', async () => {
    api.confirmar.mockReturnValue(recusaCom(422));

    await decisao.confirmar('r1', ITEM);

    expect(decisao.aviso()).toEqual({
      titulo: 'Não foi possível decidir o item',
      texto: TODAS_AS_CAUSAS,
    });
    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });

  it('na falha do servidor, tira a revisão da tela com o texto de antes e notifica', async () => {
    api.confirmar.mockReturnValue(recusaCom(503));

    await decisao.confirmar('r1', ITEM);

    expect(decisao.falha()).toEqual({
      titulo: 'Não foi possível concluir a decisão',
      texto: 'A operação está bloqueada.',
    });
    expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(1);
  });
});
