import { signal } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure, type ProblemDetails } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CategoriaDaRemocao,
  PerfisApi,
  VersoesDoPerfilApi,
} from '@uniplus/shared-data/autorizacao';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  duasCausasDoCampo,
} from '../../../shared/formulario/recusas.testing';
import { DocumentoDaVersaoService } from './documento-da-versao.service';
import { traduzirFalha } from '../testes';
import { EnvioDaVersao } from './envio-da-versao';
import { EscritaDoPerfil } from './escrita-do-perfil';
import { LeituraDosPerfis } from './leitura-dos-perfis';
import { RemocaoDePermissoes } from './remocao-de-permissoes';

/** A falha 503 do servidor com as causas dadas. */
function falhaDoServidor(errors: ProblemDetails['errors']) {
  const problema = {
    type: 'x',
    title: 'Não foi possível remover as permissões.',
    status: 503,
    code: 'uniplus.concorrencia.espera_esgotada',
    traceId: 't',
    errors,
  };
  return apiFailure(problema, 503, new HttpHeaders());
}

describe('RemocaoDePermissoes', () => {
  const perfis = { remover: vi.fn() };
  const notificacoes = { success: vi.fn(), errorFromProblem: vi.fn() };
  const leitura = { carregando: signal(false), mensagemDeErro: signal(null), recarregar: vi.fn() };
  let remocao: RemocaoDePermissoes;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        RemocaoDePermissoes,
        EnvioDaVersao,
        EscritaDoPerfil,
        { provide: LeituraDosPerfis, useValue: leitura },
        { provide: PerfisApi, useValue: perfis },
        { provide: VersoesDoPerfilApi, useValue: {} },
        {
          provide: DocumentoDaVersaoService,
          useValue: {
            textoDaFalha: traduzirFalha,
          },
        },
        { provide: NotificationService, useValue: notificacoes },
      ],
    });
    remocao = TestBed.inject(RemocaoDePermissoes);
    remocao.abrir();
    remocao.alternar('selecao:processos:configurar');
    remocao.form.setValue({ motivo: 'Excesso.', categoria: CategoriaDaRemocao.ERRO_DE_COMPOSICAO });
  });

  it('na falha do servidor que gira a chave, mostra as causas das permissões e o título da API no aviso', async () => {
    const causas = [...duasCausasDoCampo('permissoes'), ...CAUSAS_SEM_LUGAR_NA_TELA];
    perfis.remover.mockReturnValue(of(falhaDoServidor(causas)));

    await remocao.confirmar('p1');

    expect(remocao.erro()).toBe('Não foi possível remover as permissões.');
    expect(remocao.erroDasPermissoes()).toBe('Primeira recusa do campo. Segunda recusa do campo.');
    expect(notificacoes.errorFromProblem).toHaveBeenCalledTimes(1);
  });
});
