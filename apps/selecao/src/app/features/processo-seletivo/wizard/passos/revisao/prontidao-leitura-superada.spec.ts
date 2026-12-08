import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OPERACOES_DE_PUBLICACAO } from './operacoes-de-publicacao';
import { ProntidaoDaPublicacao } from './prontidao-da-publicacao.service';

const cabecalhos = new HttpHeaders();

describe('Leituras superadas da prontidão', () => {
  it.each(['sucesso', 'erro'])('descarta leitura antiga com mesmo id e data: %s', async (tipo) => {
    const antiga = new Subject<ReturnType<typeof resultado>>();
    const servico = montar(antiga);
    const primeira = servico.recarregar('id', null);
    await servico.recarregar('id', null);
    if (tipo === 'erro') antiga.error(new Error('falha antiga'));
    else antiga.next(resultado('antiga'));
    await primeira;
    expect(servico.estrutural()?.[0]?.codigo).toBe('nova');
    expect(servico.erro()).toBeNull();
  });
});

function montar(antiga: Subject<ReturnType<typeof resultado>>) {
  const obterConformidade = vi
    .fn()
    .mockReturnValueOnce(antiga)
    .mockReturnValue(of(resultado('nova')));
  const obterConformidadeLegal = () => of(apiOk({ regras: [], avisos: [] }, 200, cabecalhos));
  TestBed.configureTestingModule({
    providers: [
      ProntidaoDaPublicacao,
      { provide: OPERACOES_DE_PUBLICACAO, useValue: { obterConformidade, obterConformidadeLegal } },
      { provide: TiposAtoApi, useValue: { listar: () => of(apiOk([], 200, cabecalhos)) } },
    ],
  });
  return TestBed.inject(ProntidaoDaPublicacao);
}

function resultado(codigo: string) {
  return apiOk(
    { itens: [{ codigo, dimensao: '', mensagem: '', ok: true }], avisos: [] },
    200,
    cabecalhos,
  );
}
