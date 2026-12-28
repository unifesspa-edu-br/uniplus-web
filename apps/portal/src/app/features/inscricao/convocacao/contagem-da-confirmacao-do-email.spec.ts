import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';

const resposta: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
  ultimoPedido: {
    endereco: 'pessoa.teste@gmail.com',
    confirmado: false,
    venceEm: '2027-01-01T00:00:00Z',
    segundosParaVencer: 62,
    tentativasRestantes: 5,
  },
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 3,
  alteravelAte: '2027-01-31T21:00:00Z',
};

describe('Contagem da confirmação do e-mail', () => {
  let contagem: ContagemDaConfirmacaoDoEmail;
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [ContagemDaConfirmacaoDoEmail] });
    contagem = TestBed.inject(ContagemDaConfirmacaoDoEmail);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('conta a validade e a espera desde os segundos recebidos', () => {
    contagem.receber(resposta);
    vi.advanceTimersByTime(2000);
    expect(contagem.segundosParaVencer()).toBe(60);
    expect(contagem.segundosParaNovoCodigo()).toBe(1);
    expect(contagem.anuncio()).toBe('O código vence em até um minuto.');
    vi.advanceTimersByTime(1000);
    expect(contagem.anuncio()).toBe('Você pode pedir outro código.');
    vi.advanceTimersByTime(59000);
    expect(contagem.anuncio()).toBe('O código venceu.');
  });

  it('aplica a espera recebida depois sem reiniciar a validade', () => {
    contagem.receber(resposta);
    vi.advanceTimersByTime(2000);
    contagem.receberEspera(120);
    vi.advanceTimersByTime(5000);
    expect(contagem.segundosParaVencer()).toBe(55);
    expect(contagem.segundosParaNovoCodigo()).toBe(115);
  });

  it('não altera o prazo quando a hora do aparelho muda', () => {
    contagem.receber(resposta);
    vi.setSystemTime(new Date('2040-01-01T00:00:00Z'));
    vi.advanceTimersByTime(2000);
    expect(contagem.segundosParaVencer()).toBe(60);
    expect(contagem.segundosParaNovoCodigo()).toBe(1);
  });

  it('interrompe o temporizador ao destruir o dono', () => {
    contagem.receber(resposta);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });
});
