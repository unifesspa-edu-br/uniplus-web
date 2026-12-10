import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  type CenarioDaRevisao,
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  responderLeituraDosAnexos,
  ROTA_PUBLICACAO,
} from './revisao.testing';

async function preparar(cenario: CenarioDaRevisao): Promise<void> {
  prepararCamposLocais(cenario);
  await criarProcesso(cenario);
  await flushProntidaoVerde(cenario);
}

async function recusar(cenario: CenarioDaRevisao, status: number, extras: object = {}) {
  const envio = cenario.componente.persistir();
  await responderLeituraDosAnexos(cenario);
  cenario.controller
    .expectOne(ROTA_PUBLICACAO)
    .flush(
      { title: 'Título externo', code: 'externo.erro', status, ...extras },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
  return envio;
}

describe('publicação com falha externa', () => {
  let cenario: CenarioDaRevisao;
  usarRevisao((montado) => {
    cenario = montado;
  });

  it.each([400, 500])('usa a mensagem padrão na resposta %i', async (status) => {
    await preparar(cenario);
    const resultado = await recusar(cenario, status);
    expect(resultado.messages).toEqual([MENSAGEM_SEM_RESPOSTA]);
    if (status === 400) {
      expect(TestBed.inject(RecusasDaPublicacao).resposta()?.titulo).toBe(MENSAGEM_SEM_RESPOSTA);
      await responderLeituraDosAnexos(cenario);
      await flushProntidaoVerde(cenario);
    }
  });

  it('não registra causas nem pendências recebidas de uma recusa externa', async () => {
    await preparar(cenario);
    await recusar(cenario, 400, {
      errors: [{ field: '/nome', code: 'externo.causa', message: 'Causa externa' }],
      pendencias: [{ codigo: 'externo', dimensao: 'externa', mensagem: 'Pendência externa' }],
    });
    const registro = TestBed.inject(RecusasDaPublicacao);
    await responderLeituraDosAnexos(cenario);
    await flushProntidaoVerde(cenario);
    expect(registro.recusas()).toEqual([]);
    expect(registro.checklist()?.pendencias).toEqual([]);
  });
});
