import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReleituraDosIdentificadores } from '../wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { MotivoDaEdicaoDoProcesso } from './motivo-da-edicao-do-processo.service';
import { IDS_DO_MOTIVO_DA_EDICAO } from './motivos-da-edicao-do-processo';

describe('MotivoDaEdicaoDoProcesso', () => {
  let criacaoIndefinida: ReturnType<typeof signal<boolean>>;
  let enviando: ReturnType<typeof signal<boolean>>;
  let gravacaoSemResposta: ReturnType<typeof signal<string | null>>;

  beforeEach(() => {
    criacaoIndefinida = signal(false);
    enviando = signal(true);
    gravacaoSemResposta = signal<string | null>(null);
    TestBed.configureTestingModule({
      providers: [
        MotivoDaEdicaoDoProcesso,
        { provide: GravacaoDoProcesso, useValue: { enviando, gravacaoSemResposta } },
        {
          provide: ProcessoSeletivoStore,
          useValue: {
            operacaoEmAndamento: signal(false),
            releituraPendente: signal(false),
            criacaoIndefinida,
          },
        },
        { provide: ReleituraDosIdentificadores, useValue: { pendente: signal(null) } },
      ],
    });
  });

  it('troca o motivo ao encerrar o envio sem resposta e o remove ao resolver a pendência', () => {
    const motivo = TestBed.inject(MotivoDaEdicaoDoProcesso);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    enviando.set(false);
    gravacaoSemResposta.set('taxa');
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    gravacaoSemResposta.set(null);
    expect(motivo.idDoMotivo()).toBeNull();
  });
  it('identifica a criação sem resposta', () => {
    enviando.set(false);
    criacaoIndefinida.set(true);
    expect(TestBed.inject(MotivoDaEdicaoDoProcesso).idDoMotivo()).toBe(
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
  });

  it('prioriza a ação em andamento sobre a criação sem resposta', () => {
    enviando.set(false);
    criacaoIndefinida.set(true);
    const motivo = TestBed.inject(MotivoDaEdicaoDoProcesso);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    enviando.set(true);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
  });

  it('remove o motivo ao resolver a criação sem resposta', () => {
    enviando.set(false);
    criacaoIndefinida.set(true);
    const motivo = TestBed.inject(MotivoDaEdicaoDoProcesso);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    criacaoIndefinida.set(false);
    expect(motivo.idDoMotivo()).toBeNull();
  });
});
