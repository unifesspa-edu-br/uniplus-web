import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDoEmailNoFormularioProvedor } from './confirmacao-do-email-no-formulario.provedor';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { PEDIDO } from './convocacao.testing';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { LigacaoDaConfirmacaoDoEmail } from './ligacao-da-confirmacao-do-email';

const confirmacao: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
  ultimoPedido: null,
  enderecoSugerido: 'pessoa.teste@gmail.com',
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '',
};

function carga(endereco: string, aceitaEnvio = true): ConvocacaoCarregada {
  return {
    identificacao: PEDIDO,
    aceitaEnvio,
    confirmacaoDoEmail: {
      confirmacaoDoEmail: confirmacao,
      respostas: { EMAIL_GOOGLE_BANCA: endereco },
    },
    formulario: {
      inicial: { respostas: { EMAIL_GOOGLE_BANCA: endereco || confirmacao.enderecoSugerido } },
    },
  } as unknown as ConvocacaoCarregada;
}

describe('ligação da confirmação do e-mail', () => {
  const carregada = signal<ConvocacaoCarregada | null>(null);
  const digitado = signal('');
  const receberFormulario = vi.fn();
  const provedor = { identificacao: signal(null), podeEditar: signal(false) };

  beforeEach(() => {
    carregada.set(null);
    digitado.set('');
    receberFormulario.mockClear();
    TestBed.configureTestingModule({
      providers: [
        LigacaoDaConfirmacaoDoEmail,
        { provide: LeituraDaConvocacao, useValue: { carregada } },
        {
          provide: ConfirmacaoDoEmail,
          useValue: { enderecoDigitado: digitado, receberFormulario, recomecar: vi.fn() },
        },
        { provide: ConfirmacaoDoEmailNoFormularioProvedor, useValue: provedor },
      ],
    });
    TestBed.inject(LigacaoDaConfirmacaoDoEmail);
  });

  it('entrega o endereço gravado e inicia a edição com a sugestão', () => {
    carregada.set(carga(''));
    TestBed.tick();
    expect(receberFormulario).toHaveBeenCalledWith('', confirmacao);
    expect(digitado()).toBe(confirmacao.enderecoSugerido);
    expect(provedor.identificacao()).toEqual(PEDIDO);
    expect(provedor.podeEditar()).toBe(true);
  });

  it('atualiza o endereço gravado sem sobrescrever a edição', () => {
    const anterior = carga('anterior.teste@gmail.com');
    carregada.set(anterior);
    TestBed.tick();
    digitado.set('digitado.teste@gmail.com');
    carregada.set({ ...carga('gravado.teste@gmail.com', false), formulario: anterior.formulario });
    TestBed.tick();
    expect(receberFormulario).toHaveBeenLastCalledWith('gravado.teste@gmail.com', confirmacao);
    expect(digitado()).toBe('digitado.teste@gmail.com');
    expect(provedor.podeEditar()).toBe(false);
  });
});
