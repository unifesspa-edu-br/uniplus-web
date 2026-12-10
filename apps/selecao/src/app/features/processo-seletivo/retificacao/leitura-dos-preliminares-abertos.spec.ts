import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CiclosNovosDaRetificacao } from './ciclos-novos-da-retificacao';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { ciclo, consulta, produto } from './preliminares.testing';

const resposta = (versao: number, aberta: boolean) =>
  of(
    apiOk(
      consulta(aberta ? [produto({ cicloNovoNaRetificacao: ciclo })] : [], versao),
      200,
      new HttpHeaders(),
    ),
  );
const obter = vi.fn();
const base = signal<ReturnType<typeof baseDaRetificacao> | null>(null);
async function concluir(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('Leitura dos preliminares abertos', () => {
  beforeEach(() => {
    base.set(null);
    obter.mockReset();
    TestBed.configureTestingModule({
      providers: [
        LeituraDosPreliminaresAbertos,
        CiclosNovosDaRetificacao,
        { provide: RetificacaoEmEdicao, useValue: { base } },
        { provide: DocumentosEAtosDoProcessoApi, useValue: { obterProdutosPrevistos: obter } },
      ],
    });
  });
  it('mantém marcas após falha e nova leitura e informa quando saem', async () => {
    obter
      .mockReturnValueOnce(resposta(3, true))
      .mockReturnValueOnce(throwError(() => new Error()))
      .mockReturnValueOnce(resposta(3, true))
      .mockReturnValueOnce(resposta(3, false));
    const leitura = TestBed.inject(LeituraDosPreliminaresAbertos);
    const ciclos = TestBed.inject(CiclosNovosDaRetificacao);
    base.set(baseDaRetificacao());
    TestBed.tick();
    await concluir();
    ciclos.marcar(ciclos.disponiveis()[0], true);
    leitura.tentarDeNovo();
    await concluir();
    expect(leitura.falha()).not.toBeNull();
    expect(ciclos.marcados()).toHaveLength(1);
    leitura.tentarDeNovo();
    await concluir();
    expect(leitura.conferida()).toBe(true);
    expect(ciclos.marcados()).toHaveLength(1);
    leitura.tentarDeNovo();
    await concluir();
    expect(leitura.marcasRetiradas()).toBe(true);
    expect(ciclos.marcados()).toHaveLength(0);
  });
  it('recusa lista de outra versão e permite tentar de novo', async () => {
    obter.mockReturnValueOnce(resposta(4, true)).mockReturnValueOnce(resposta(3, true));
    const leitura = TestBed.inject(LeituraDosPreliminaresAbertos);
    const ciclos = TestBed.inject(CiclosNovosDaRetificacao);
    base.set(baseDaRetificacao());
    TestBed.tick();
    await concluir();
    expect(leitura.falha()?.status).toBe(409);
    expect(ciclos.disponiveis()).toHaveLength(0);
    leitura.tentarDeNovo();
    await concluir();
    expect(leitura.conferida()).toBe(true);
    expect(ciclos.disponiveis()).toHaveLength(1);
  });
});
