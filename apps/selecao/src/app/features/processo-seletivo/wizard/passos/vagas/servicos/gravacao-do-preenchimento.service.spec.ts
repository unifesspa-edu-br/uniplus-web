import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import { GravacaoDoPreenchimento } from './gravacao-do-preenchimento.service';

describe('GravacaoDoPreenchimento', () => {
  const enviar = vi.fn();
  const bloco = { ordemDeOcupacao: ['AC'] };
  beforeEach(() => {
    enviar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        GravacaoDoPreenchimento,
        { provide: CadastroInicial, useValue: { definirPreenchimentoDasVagas: enviar } },
      ],
    });
  });

  it('não envia quando não há bloco', async () => {
    expect(await TestBed.inject(GravacaoDoPreenchimento).gravar('p', null)).toEqual({ ok: true });
    expect(enviar).not.toHaveBeenCalled();
  });

  it('envia o bloco fornecido', async () => {
    enviar.mockResolvedValue({ ok: true });
    expect(await TestBed.inject(GravacaoDoPreenchimento).gravar('p', bloco)).toEqual({ ok: true });
    expect(enviar).toHaveBeenCalledWith('p', bloco);
  });

  it('preserva a recusa e o campo informado pela API', async () => {
    const problem = {
      status: 422,
      errors: [{ code: 'regra', field: 'ordemDeOcupacao', message: 'Inválida' }],
    };
    enviar.mockResolvedValue({ ok: false, problem, inconclusiva: false });
    const servico = TestBed.inject(GravacaoDoPreenchimento);
    expect(await servico.gravar('p', bloco)).toEqual({ ok: false, problem, inconclusiva: false });
    expect(servico.recusa()).toEqual(problem);
  });

  it('preserva uma falha de rede inconclusiva', async () => {
    const problem = { status: 0, title: 'Rede indisponível' };
    enviar.mockResolvedValue({ ok: false, problem, inconclusiva: true });
    expect(await TestBed.inject(GravacaoDoPreenchimento).gravar('p', bloco)).toEqual({
      ok: false,
      problem,
      inconclusiva: true,
    });
  });
});
