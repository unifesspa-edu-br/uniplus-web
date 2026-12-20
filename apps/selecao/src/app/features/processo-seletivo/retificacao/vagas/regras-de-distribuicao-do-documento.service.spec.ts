import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RegrasCatalogoApi,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const documento = (versao: string) =>
  ({
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    distribuicaoVagas: [
      {
        ofertaCursoCodigo: 'A',
        regraDistribuicao: { codigo: 'R', versao },
        modalidades: [{ codigo: 'A' }],
      },
    ],
  }) as DocumentoDaConfiguracao;
const regra = (modalidadesAdmitidas: string[] | null) =>
  ({ modalidadesAdmitidas }) as RegraCatalogoDto;

describe('regras de distribuição do documento', () => {
  const atual = signal<DocumentoDaConfiguracao | null>(null);
  const obterVersao = vi.fn();
  beforeEach(() => {
    atual.set(documento('1'));
    obterVersao.mockReset();
    TestBed.configureTestingModule({
      providers: [
        RegrasDeDistribuicaoDoDocumento,
        { provide: RetificacaoEmEdicao, useValue: { documento: atual } },
        { provide: RegrasCatalogoApi, useValue: { obterVersao } },
      ],
    });
  });

  it('lê a versão exata e identifica conjunto aberto ou fechado', () => {
    obterVersao
      .mockReturnValueOnce(of({ ok: true, data: regra(null) }))
      .mockReturnValueOnce(of({ ok: true, data: regra(['A']) }));
    const servico = TestBed.inject(RegrasDeDistribuicaoDoDocumento);
    TestBed.tick();
    expect(obterVersao).toHaveBeenCalledWith('R', '1');
    expect(servico.temOfertaAberta()).toBe(true);
    servico.tentarDeNovo();
    expect(servico.temOfertaAberta()).toBe(false);
    expect(servico.situacao()).toBe('pronta');
  });

  it('informa falha e permite tentar novamente', () => {
    obterVersao
      .mockReturnValueOnce(of({ ok: false, problem: {} }))
      .mockReturnValueOnce(of({ ok: true, data: regra([]) }));
    const servico = TestBed.inject(RegrasDeDistribuicaoDoDocumento);
    TestBed.tick();
    expect(servico.situacao()).toBe('falhou');
    servico.tentarDeNovo();
    expect(servico.situacao()).toBe('pronta');
  });

  it('relê ao mudar a versão e cancela a leitura anterior', () => {
    const pendente = new Subject();
    obterVersao
      .mockReturnValueOnce(pendente)
      .mockReturnValueOnce(of({ ok: true, data: regra([]) }));
    const servico = TestBed.inject(RegrasDeDistribuicaoDoDocumento);
    TestBed.tick();
    expect(servico.situacao()).toBe('carregando');
    atual.set(documento('2'));
    TestBed.tick();
    expect(obterVersao).toHaveBeenLastCalledWith('R', '2');
    expect(pendente.observed).toBe(false);
    expect(servico.situacao()).toBe('pronta');
  });

  it('trata erro de leitura e documento sem ofertas', () => {
    obterVersao.mockReturnValue(throwError(() => new Error()));
    const servico = TestBed.inject(RegrasDeDistribuicaoDoDocumento);
    TestBed.tick();
    expect(servico.situacao()).toBe('falhou');
    atual.set(null);
    TestBed.tick();
    expect(servico.situacao()).toBe('pronta');
    expect(servico.regras()).toEqual([]);
  });
});
