import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type ApiResult, apiFailure, apiOk } from '@uniplus/shared-core/http';
import { type ConfirmacaoDoEmailDto, ConvocacoesApi } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDoEmailNoFormularioProvedor } from './confirmacao-do-email-no-formulario.provedor';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';
import { PEDIDO } from './convocacao.testing';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { LigacaoDaConfirmacaoDoEmail } from './ligacao-da-confirmacao-do-email';

const resposta: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
  ultimoPedido: null,
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: null,
};

const pedidoAnterior = {
  endereco: 'primeiro.teste@gmail.com',
  confirmado: true,
  venceEm: '2027-01-01T00:00:00Z',
  segundosParaVencer: 120,
  tentativasRestantes: 3,
};

function carga(endereco: string, codigo = PEDIDO.formularioCodigo): ConvocacaoCarregada {
  return {
    identificacao: { ...PEDIDO, formularioCodigo: codigo },
    aceitaEnvio: true,
    confirmacaoDoEmail: {
      confirmacaoDoEmail: resposta,
      respostas: { EMAIL_GOOGLE_BANCA: endereco },
    },
    formulario: { inicial: { respostas: { EMAIL_GOOGLE_BANCA: endereco } } },
  } as unknown as ConvocacaoCarregada;
}

describe('confirmação do e-mail ao recomeçar o formulário', () => {
  const carregada = signal<ConvocacaoCarregada | null>(null);
  let estado: ConfirmacaoDoEmail;
  let contagem: ContagemDaConfirmacaoDoEmail;
  let pedidos: Subject<ApiResult<ConfirmacaoDoEmailDto>>[];
  let confirmacoes: Subject<ApiResult<ConfirmacaoDoEmailDto>>;

  beforeEach(() => {
    carregada.set(null);
    pedidos = [];
    confirmacoes = new Subject();
    TestBed.configureTestingModule({
      providers: [
        LigacaoDaConfirmacaoDoEmail,
        ConfirmacaoDoEmail,
        ContagemDaConfirmacaoDoEmail,
        { provide: LeituraDaConvocacao, useValue: { carregada } },
        {
          provide: ConfirmacaoDoEmailNoFormularioProvedor,
          useValue: { identificacao: signal(null), podeEditar: signal(false) },
        },
        {
          provide: ConvocacoesApi,
          useValue: {
            pedirCodigoDeConfirmacaoDoEmail: vi.fn(() => {
              const pedido = new Subject<ApiResult<ConfirmacaoDoEmailDto>>();
              pedidos.push(pedido);
              return pedido;
            }),
            confirmarEmail: vi.fn(() => confirmacoes),
          },
        },
      ],
    });
    estado = TestBed.inject(ConfirmacaoDoEmail);
    contagem = TestBed.inject(ContagemDaConfirmacaoDoEmail);
    TestBed.inject(LigacaoDaConfirmacaoDoEmail);
  });

  it('limpa o estado anterior ao trocar de formulário', () => {
    carregada.set(carga('primeiro.teste@gmail.com'));
    TestBed.tick();
    estado.receberFormulario('primeiro.teste@gmail.com', {
      ...resposta,
      ultimoPedido: pedidoAnterior,
    });
    estado.pedirCodigo(PEDIDO);
    pedidos[0].next(
      apiFailure(
        { type: '', title: 'Aguarde', status: 429, code: 'aguarde', traceId: '' },
        429,
        new HttpHeaders({ 'Retry-After': '120' }),
      ),
    );
    estado.confirmar(PEDIDO, '12345678');
    confirmacoes.next(
      apiFailure(
        { type: '', title: 'Recusado', status: 422, code: 'recusado', traceId: '' },
        422,
        new HttpHeaders(),
      ),
    );
    carregada.set(carga('novo.teste@gmail.com', 'OUTRO'));
    TestBed.tick();
    expect(estado.enderecoDigitado()).toBe('novo.teste@gmail.com');
    expect(estado.enderecoGravado()).toBe('novo.teste@gmail.com');
    expect(estado.resposta()?.ultimoPedido).toBeNull();
    expect(estado.recusaDoPedido()).toBeNull();
    expect(estado.recusaDaConfirmacao()).toBeNull();
    expect(estado.pedindoCodigo()).toBe(false);
    expect(estado.confirmando()).toBe(false);
    expect(contagem.segundosParaVencer()).toBe(0);
    expect(contagem.segundosParaNovoCodigo()).toBe(0);
    expect(contagem.anuncio()).toBe('');
  });

  it('usa o endereço da nova partida para a mesma identificação', () => {
    carregada.set(carga('primeiro.teste@gmail.com'));
    TestBed.tick();
    estado.enderecoDigitado.set('digitado.teste@gmail.com');
    carregada.set(carga('novo.teste@gmail.com'));
    TestBed.tick();
    expect(estado.enderecoDigitado()).toBe('novo.teste@gmail.com');
  });

  it('descarta resposta e encerramento do pedido anterior', () => {
    carregada.set(carga('primeiro.teste@gmail.com'));
    TestBed.tick();
    estado.pedirCodigo(PEDIDO);
    carregada.set(carga('novo.teste@gmail.com', 'OUTRO'));
    TestBed.tick();
    estado.pedirCodigo({ ...PEDIDO, formularioCodigo: 'OUTRO' });
    pedidos[0].next(apiOk({ ...resposta, ultimoPedido: pedidoAnterior }, 200, new HttpHeaders()));
    pedidos[0].complete();
    expect(estado.resposta()?.situacao.codigo).toBe('NAO_INFORMADO');
    expect(estado.resposta()?.ultimoPedido).toBeNull();
    expect(estado.pedindoCodigo()).toBe(true);
  });
});
