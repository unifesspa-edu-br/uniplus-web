import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { describe, expect, it } from 'vitest';
import { AnaliseDaRetificacao } from './analise-da-retificacao.service';
import {
  documentoDaVersao,
  provedoresDeLeitura,
  rotaDoProcesso,
  PROCESSO_ID,
} from './retificacao.testing';

const rota = `${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`;
const pedido = (nome: string) => ({ configuracao: documentoDaVersao(nome), ciclosNovos: [] });

describe('respostas da análise', () => {
  it('descarta resposta de pedido anterior', async () => {
    TestBed.configureTestingModule({ providers: [...provedoresDeLeitura, AnaliseDaRetificacao] });
    const analise = TestBed.inject(AnaliseDaRetificacao);
    const http = TestBed.inject(HttpTestingController);
    const primeiro = analise.conferir(PROCESSO_ID, pedido('Um'), 'v1');
    const anterior = http.expectOne(rota);
    const segundo = analise.conferir(PROCESSO_ID, pedido('Dois'), 'v2');
    http
      .expectOne(rota)
      .flush({ partesAlteradas: [{ codigo: 'atual', nome: 'Atual', ponteiro: '/' }], errors: [] });
    await segundo;
    anterior.flush({ partesAlteradas: [], errors: [] });
    await primeiro;
    expect(analise.resultado()?.partesAlteradas[0]?.nome).toBe('Atual');
  });
});
