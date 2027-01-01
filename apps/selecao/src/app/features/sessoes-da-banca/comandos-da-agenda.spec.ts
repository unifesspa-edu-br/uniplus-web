import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SessoesDaBancaApi } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';

import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { sessaoPresencial } from './sessoes-da-banca.testing';

describe('conclusão do registro de frequência', () => {
  it('fecha o comando, relê a agenda e informa a conclusão', () => {
    const reler = vi.fn();
    const success = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        ComandosDaAgenda,
        { provide: SessoesDaBancaApi, useValue: {} },
        { provide: EstadoDaAgenda, useValue: { local: signal({}), reler } },
        { provide: MarcacaoDePessoas, useValue: { desmarcarConvocacoes: vi.fn() } },
        { provide: EnviosDaAgenda, useValue: { descartar: vi.fn() } },
        { provide: NotificationService, useValue: { success } },
      ],
    });
    const comandos = TestBed.inject(ComandosDaAgenda);
    comandos.abrir({ tipo: 'registrar', sessao: sessaoPresencial() });
    comandos.concluirRegistro({
      local: { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' },
      alvo: { sessao: sessaoPresencial(), periodo: 'período' },
      pedido: { registros: [] },
    });
    expect(comandos.aberto()).toBeNull();
    expect(reler).toHaveBeenCalledOnce();
    expect(success).toHaveBeenCalledExactlyOnceWith('Frequência registrada.');
  });
});

describe('conclusão das faltas', () => {
  it.each([1, 2])('desmarca %i pessoas, fecha, relê e encaminha o foco', (quantidade) => {
    const reler = vi.fn();
    const success = vi.fn();
    const desmarcarConvocacoes = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        ComandosDaAgenda,
        { provide: SessoesDaBancaApi, useValue: {} },
        { provide: EstadoDaAgenda, useValue: { local: signal({}), reler } },
        { provide: MarcacaoDePessoas, useValue: { desmarcarConvocacoes } },
        { provide: EnviosDaAgenda, useValue: { descartar: vi.fn() } },
        { provide: NotificationService, useValue: { success } },
      ],
    });
    const comandos = TestBed.inject(ComandosDaAgenda);
    const pessoas = Array.from({ length: quantidade }, (_, i) => ({
      convocacaoId: `${i}`,
      chamadaId: 'c',
      numeroInscricao: `${i}`,
    }));
    comandos.abrir({ tipo: 'registrar-faltas' });
    comandos.concluirFaltas({
      local: { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' },
      alvo: { chamadaId: 'c', pessoas },
      pedido: { sessoes: [] },
    });
    expect(desmarcarConvocacoes).toHaveBeenCalledWith(
      pessoas.map(({ convocacaoId }) => convocacaoId),
    );
    expect(comandos.aberto()).toBeNull();
    expect(comandos.devolverOFoco()).toBe(false);
    expect(comandos.focoAposReleitura()).toBe(1);
    expect(reler).toHaveBeenCalledOnce();
    expect(success).toHaveBeenCalledWith(
      quantidade === 1 ? '1 falta registrada' : '2 faltas registradas',
    );
  });
});
