import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { DadosCandidatoApi } from '@uniplus/shared-data/configuracao';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { DadosDoDesempate } from './dados-do-desempate.service';

describe('DadosDoDesempate', () => {
  let resposta: Subject<unknown>;

  beforeEach(() => {
    resposta = new Subject<unknown>();
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        DadosDoDesempate,
        {
          provide: DadosCandidatoApi,
          useValue: { listar: () => resposta },
        },
      ],
    });
  });

  it('sobe a espera antes da resposta e a derruba junto da falha', () => {
    const dados = TestBed.inject(DadosDoDesempate);

    dados.carregar();
    expect(dados.pendente()).toBe(true);
    expect(dados.falha()).toBeNull();

    resposta.next({ ok: false, problem: { status: 500, title: 'Falha informada pela API' } });
    expect(dados.pendente()).toBe(false);
    expect(dados.falha()).toBe('Falha informada pela API');
    expect(dados.lido()).toBe(false);
  });

  it('mostra a mensagem padrão quando a leitura não responde', () => {
    const dados = TestBed.inject(DadosDoDesempate);
    dados.carregar();
    resposta.error(new Error('rede'));

    expect(dados.falha()).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });

  it('apaga a falha ao tentar de novo e marca o catálogo como lido quando chega', () => {
    const dados = TestBed.inject(DadosDoDesempate);
    dados.carregar();
    resposta.next({ ok: false, problem: { status: 500, title: 'Falha informada pela API' } });

    dados.carregar();
    expect(dados.falha()).toBeNull();
    expect(dados.pendente()).toBe(true);

    resposta.next(apiOk([], 200, new HttpHeaders()));
    expect(dados.pendente()).toBe(false);
    expect(dados.lido()).toBe(true);
  });
});
