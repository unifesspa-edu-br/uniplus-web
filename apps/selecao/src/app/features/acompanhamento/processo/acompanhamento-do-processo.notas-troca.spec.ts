import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  PublicacaoDoProcessoApi,
  SELECAO_BASE_PATH,
  type SnapshotVigenteDto,
} from '@uniplus/shared-data/selecao';
import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { processoComBancas } from '../bancas/bancas.testing';
import { EnviosDasBancas } from '../bancas/envios-das-bancas';
import * as leituraDoEnem from '../../processo-seletivo/notas-do-enem/leitura-da-etapa-do-enem';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';
import {
  ConsultaDoAcompanhamento,
  type SituacaoDoAcompanhamento,
} from './consulta-do-acompanhamento';

const SNAPSHOT: SnapshotVigenteDto = {
  snapshotPublicacaoId: 'snapshot',
  atoId: 'ato',
  schemaVersion: '1',
  algoritmoHash: 'algoritmo',
  hashConfiguracao: 'configuracao',
  hashEdital: 'edital',
  configuracao: { etapas: [{ id: 'enem', nome: 'ENEM', tipoEtapa: { notaDeOrigemNoEnem: true } }] },
};

@Component({ standalone: true, template: '' })
class PaginaObservada extends AcompanhamentoDoProcessoPage {
  estadoObservado() {
    return this.estadoDasNotas();
  }
}

function espionarLeitura() {
  return vi.spyOn(leituraDoEnem, 'lerEtapaDoEnemPublicada');
}

describe('troca durante a leitura das notas', () => {
  const pessoa = signal('pessoa-1');
  const situacao = signal<SituacaoDoAcompanhamento>({ estado: 'lendo' });
  let respostas: Subject<ApiResult<SnapshotVigenteDto>>[];
  let leitura: ReturnType<typeof espionarLeitura>;

  beforeEach(() => {
    vi.restoreAllMocks();
    pessoa.set('pessoa-1');
    situacao.set({ estado: 'lendo' });
    respostas = [];
    leitura = espionarLeitura();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        CAPACIDADES_DO_TESTE,
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: PUBLICACOES_BASE_PATH, useValue: '' },
        {
          provide: UserContextService,
          useValue: { isAuthenticated: () => true, user: () => ({ id: pessoa() }) },
        },
        { provide: AceitesPendentes, useValue: { aceitesRegistrados: signal(0) } },
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: () => false, tem: () => false },
        },
        {
          provide: PublicacaoDoProcessoApi,
          useValue: {
            obterSnapshotVigente: () => {
              const resposta = new Subject<ApiResult<SnapshotVigenteDto>>();
              respostas.push(resposta);
              return resposta;
            },
          },
        },
      ],
    });
    TestBed.overrideComponent(AcompanhamentoDoProcessoPage, {
      set: {
        providers: [
          EnviosDasBancas,
          {
            provide: ConsultaDoAcompanhamento,
            useValue: {
              situacao,
              processoId: signal<string | null>(null),
              abrir: vi.fn(),
              tentarNovamente: vi.fn(),
            },
          },
        ],
      },
    });
    TestBed.overrideComponent(PaginaObservada, {
      set: {
        providers: [
          EnviosDasBancas,
          {
            provide: ConsultaDoAcompanhamento,
            useValue: {
              situacao,
              processoId: signal<string | null>(null),
              abrir: vi.fn(),
              tentarNovamente: vi.fn(),
            },
          },
        ],
      },
    });
    vi.spyOn(TestBed.inject(CapacidadesNaBancaDoProcesso), 'pessoaDaSessao').mockImplementation(
      () => pessoa(),
    );
  });

  it.each(['processo', 'pessoa', 'atual'])(
    'observa sucesso antes da limpeza: %s',
    async (troca) => {
      const fixture = TestBed.createComponent(PaginaObservada);
      situacao.set({ estado: 'lido', processo: processoComBancas() });
      fixture.detectChanges();
      const barreira = leitura.mock.results[0].value.then(() => undefined).catch(() => undefined);
      if (troca === 'pessoa') pessoa.set('pessoa-2');
      if (troca === 'processo')
        situacao.set({ estado: 'lido', processo: { ...processoComBancas(), id: 'outro' } });
      respostas[0].next(apiOk(SNAPSHOT, 200, new HttpHeaders()));
      await barreira;
      expect(leitura).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.estadoObservado()).toBe(
        troca === 'atual' ? 'enem' : 'lendo',
      );
    },
  );

  it.each(['processo', 'pessoa', 'atual'])('observa falha antes da limpeza: %s', async (troca) => {
    const fixture = TestBed.createComponent(PaginaObservada);
    situacao.set({ estado: 'lido', processo: processoComBancas() });
    fixture.detectChanges();
    const barreira = leitura.mock.results[0].value.then(() => undefined).catch(() => undefined);
    if (troca === 'pessoa') pessoa.set('pessoa-2');
    if (troca === 'processo')
      situacao.set({ estado: 'lido', processo: { ...processoComBancas(), id: 'outro' } });
    respostas[0].error(new Error('Falha'));
    await barreira;
    expect(leitura).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.estadoObservado()).toBe(troca === 'atual' ? 'falha' : 'lendo');
  });

  it.each(['processo', 'pessoa'])(
    'descarta sucesso anterior ao trocar %s e mantém o foco',
    async (troca) => {
      const fixture = TestBed.createComponent(AcompanhamentoDoProcessoPage);
      situacao.set({ estado: 'lido', processo: processoComBancas() });
      fixture.detectChanges();
      const botao = fixture.nativeElement.querySelector('#processo-aba-notas');
      botao.click();
      botao.focus();
      if (troca === 'pessoa') pessoa.set('pessoa-2');
      else situacao.set({ estado: 'lido', processo: { ...processoComBancas(), id: 'outro' } });
      respostas[0].next(apiOk(SNAPSHOT, 200, new HttpHeaders()));
      await Promise.resolve();
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Carregando informações das notas');
      expect(document.activeElement).toBe(botao);
    },
  );

  it.each(['processo', 'pessoa'])('descarta falha anterior ao trocar %s', async (troca) => {
    const fixture = TestBed.createComponent(AcompanhamentoDoProcessoPage);
    situacao.set({ estado: 'lido', processo: processoComBancas() });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('#processo-aba-notas').click();
    if (troca === 'pessoa') pessoa.set('pessoa-2');
    else situacao.set({ estado: 'lido', processo: { ...processoComBancas(), id: 'outro' } });
    respostas[0].error(new Error('Falha'));
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(
      'Não foi possível carregar as informações das notas',
    );
  });
});
