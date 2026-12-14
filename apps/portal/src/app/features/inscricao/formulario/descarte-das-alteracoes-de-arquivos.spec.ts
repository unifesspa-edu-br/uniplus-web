import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { DescarteDasAlteracoesDeArquivos } from './descarte-das-alteracoes-de-arquivos';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { type DesfechoDoDescarte } from './envio-de-documentos-da-inscricao';

describe('DescarteDasAlteracoesDeArquivos', () => {
  const bloqueada = signal(false);
  const descartarAlteracoes = vi.fn<() => Promise<DesfechoDoDescarte>>();
  const dizer = vi.fn();

  beforeEach(() => {
    bloqueada.set(false);
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        DescarteDasAlteracoesDeArquivos,
        {
          provide: GravacaoDaInscricao,
          useValue: { bloqueada, envioDeDocumentos: () => ({ descartarAlteracoes }) },
        },
        { provide: AnuncioDaInscricao, useValue: { dizer } },
      ],
    });
  });

  it('não descarta durante uma gravação', async () => {
    bloqueada.set(true);
    const servico = TestBed.inject(DescarteDasAlteracoesDeArquivos);
    expect(servico.indisponivel()).toBe(true);
    expect(await servico.descartar()).toBe(false);
    expect(descartarAlteracoes).not.toHaveBeenCalled();
  });

  it('ignora outro clique enquanto aguarda e anuncia o sucesso', async () => {
    let concluir!: (resultado: DesfechoDoDescarte) => void;
    descartarAlteracoes.mockReturnValue(
      new Promise((resolve) => {
        concluir = resolve;
      }),
    );
    const servico = TestBed.inject(DescarteDasAlteracoesDeArquivos);
    const primeira = servico.descartar();
    expect(servico.ocupado()).toBe(true);
    expect(await servico.descartar()).toBe(false);
    concluir({ ok: true });
    expect(await primeira).toBe(true);
    expect(descartarAlteracoes).toHaveBeenCalledTimes(1);
    expect(dizer).toHaveBeenCalledWith(
      'Alterações de arquivos descartadas. Vale o seu último envio.',
    );
    expect(servico.ocupado()).toBe(false);
  });

  it('guarda a recusa e limpa o erro ao tentar novamente', async () => {
    descartarAlteracoes.mockResolvedValueOnce({
      ok: false,
      mensagem: 'Não foi possível descartar.',
    });
    const servico = TestBed.inject(DescarteDasAlteracoesDeArquivos);
    expect(await servico.descartar()).toBe(false);
    expect(servico.erro()).toBe('Não foi possível descartar.');
    expect(servico.ocupado()).toBe(false);
    descartarAlteracoes.mockResolvedValueOnce({ ok: true });
    const tentativa = servico.descartar();
    expect(servico.erro()).toBeNull();
    await tentativa;
    expect(servico.ocupado()).toBe(false);
  });

  it('libera o estado ocupado se a chamada falhar inesperadamente', async () => {
    descartarAlteracoes.mockRejectedValueOnce(new Error('Falha'));
    const servico = TestBed.inject(DescarteDasAlteracoesDeArquivos);
    await expect(servico.descartar()).rejects.toThrow('Falha');
    expect(servico.ocupado()).toBe(false);
  });
});
