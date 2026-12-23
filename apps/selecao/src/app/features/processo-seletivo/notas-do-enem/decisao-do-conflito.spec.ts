import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, IDEMPOTENCY_PROBLEM_CODES } from '@uniplus/shared-core/idempotency';
import { NotasDoEnemApi, type DecisaoVigenteDoConflitoDto } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MudancasNaImportacao } from './fim-da-importacao/mudancas-na-importacao';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';
import { PedidosComChave } from './pedidos-com-chave';
import { umConflito } from './conflito-do-retorno.testing';

const escopo = { processoId: 'processo', etapaId: 'etapa', edicao: '2025' };
const conflito = umConflito();
const pedido = {
  escopo,
  alvo: { ocorrenciaId: conflito.ocorrenciaId, ofertaCursoId: conflito.cursos[0].oferta.id },
  numeroDaLinha: 12,
  justificativa: 'Texto reservado',
  aoAceitar: vi.fn(),
};
const decisao = {} as DecisaoVigenteDoConflitoDto;
const sucesso = apiOk(decisao, 200, new HttpHeaders());
const falha = (status: number, code: string) =>
  apiFailure({ type: '', title: '', status, code, traceId: '' }, status, new HttpHeaders());
const codigo = (nome: string) => `uniplus.selecao.notas_do_enem.${nome}`;
let escolhido: typeof escopo | null;
let registrar: DecisaoDoConflito;
let pedidos: PedidosComChave;
const ler = vi.fn();
const decidir = vi.fn();

beforeEach(() => {
  escolhido = escopo;
  pedidos = new PedidosComChave();
  ler.mockReset().mockResolvedValue(undefined);
  decidir.mockReset();
  TestBed.configureTestingModule({
    providers: [
      DecisaoDoConflito,
      { provide: NotasDoEnemApi, useValue: { decidirConflito: decidir } },
      {
        provide: NotasDoEnemDoProcesso,
        useValue: {
          pedidosDeDecisao: pedidos,
          conflitosDaEdicao: { ler },
          escolhidoDeRetorno: () => escolhido,
        },
      },
    ],
  });
  registrar = TestBed.inject(DecisaoDoConflito);
});

describe('registro da decisão', () => {
  it('relê os conflitos ao registrar', async () => {
    decidir.mockReturnValue(of(sucesso));
    expect(await registrar.registrar(pedido)).toEqual({ estado: 'registrada' });
    expect(ler).toHaveBeenCalledOnce();
    expect(TestBed.inject(MudancasNaImportacao).revisao()).toBe(1);
  });
  it.each([
    ['escolha_repetida', true],
    ['fora_do_periodo_da_fase', true],
    ['justificativa_da_escolha_invalida', false],
  ])('explica %s', async (nome, releitura) => {
    decidir.mockReturnValue(of(falha(422, codigo(nome))));
    const resultado = await registrar.registrar(pedido);
    expect(resultado.estado).toBe('recusada');
    expect(ler).toHaveBeenCalledTimes(releitura ? 1 : 0);
    expect(TestBed.inject(MudancasNaImportacao).revisao()).toBe(0);
    expect(JSON.stringify(resultado)).not.toContain(pedido.justificativa);
  });
  it.each([
    [0, 'rede'],
    [503, 'servidor'],
    [409, IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT],
  ])('retém a chave na falha %s', async (status, code) => {
    decidir.mockReturnValue(of(falha(status, code)));
    await registrar.registrar(pedido);
    const chave = pedidos.chaveDe(
      `processo|etapa|2025|${pedido.alvo.ocorrenciaId}|${pedido.alvo.ofertaCursoId}`,
    );
    expect(chave.pendente).toBe(true);
    expect(chave.corpoPendente).toEqual({ numeroDaLinha: 12, justificativa: pedido.justificativa });
    await registrar.registrar(pedido);
    expect(decidir.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      decidir.mock.calls[1][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(ler).toHaveBeenCalledTimes(2);
    expect(TestBed.inject(MudancasNaImportacao).revisao()).toBe(2);
  });
  it('troca a chave quando o corpo muda', async () => {
    decidir.mockReturnValue(of(falha(503, 'servidor')));
    await registrar.registrar(pedido);
    await registrar.registrar({ ...pedido, justificativa: 'Outra justificativa' });
    expect(decidir.mock.calls[0][3].get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      decidir.mock.calls[1][3].get(IDEMPOTENCY_KEY_TOKEN),
    );
  });
  it('ignora pedido simultâneo e protege o identificador', async () => {
    const resposta = new Subject<typeof sucesso>();
    decidir.mockReturnValue(resposta);
    const iniciar = vi.spyOn(pedidos, 'iniciar');
    const primeiro = registrar.registrar(pedido);
    expect(await registrar.registrar(pedido)).toEqual({ estado: 'ignorada' });
    expect(iniciar.mock.calls[0][0]).toBe(
      `processo|etapa|2025|${pedido.alvo.ocorrenciaId}|${pedido.alvo.ofertaCursoId}`,
    );
    resposta.next(sucesso);
    await primeiro;
  });
  it('ignora resposta de edição que saiu da tela', async () => {
    const resposta = new Subject<typeof sucesso>();
    decidir.mockReturnValue(resposta);
    const pendente = registrar.registrar(pedido);
    escolhido = null;
    resposta.next(sucesso);
    expect(await pendente).toEqual({ estado: 'ignorada' });
    expect(ler).not.toHaveBeenCalled();
  });
});
