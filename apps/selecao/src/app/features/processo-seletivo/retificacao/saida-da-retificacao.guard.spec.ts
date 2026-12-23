import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { PermissaoDeEnviarARetificacao } from './permissao-de-enviar-a-retificacao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { SaidaDaRetificacao } from './saida-da-retificacao.guard';
import { PreenchimentoDasVagasDaRetificacao } from './vagas/preenchimento-das-vagas-da-retificacao.service';

const permitido = signal(true);
const envio = signal('parado');
const alterada = signal(false);
const arquivoCompleto = signal(false);
const faltas = signal<readonly string[]>([]);
const ato = signal(false);
const arquivos = signal(false);
const ciclos = signal<readonly string[]>([]);
const confirmar = vi.fn(() => false);

describe('Saída da retificação', () => {
  beforeEach(() => {
    permitido.set(true);
    envio.set('parado');
    alterada.set(false);
    arquivoCompleto.set(false);
    faltas.set([]);
    ato.set(false);
    arquivos.set(false);
    ciclos.set([]);
    confirmar.mockClear();
    TestBed.configureTestingModule({
      providers: [
        SaidaDaRetificacao,
        {
          provide: PreenchimentoDasVagasDaRetificacao,
          useValue: { temEscolhaDaPessoa: () => false, propostaDaTela: () => null },
        },
        { provide: ConfirmacaoDeSaida, useValue: { confirmar } },
        { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: permitido } },
        {
          provide: PublicacaoDaRetificacao,
          useValue: {
            envio: { estado: () => ({ estado: envio() }) },
            edicao: {
              arquivoCompleto,
              alteradaAlemDe: () => alterada(),
              faltasDasDatas: faltas,
              entradasInvalidas: { temAlguma: () => false },
            },
            ato: { preenchido: ato },
            arquivos: { preenchido: arquivos },
            ciclos: { marcados: ciclos },
          },
        },
      ],
    });
  });
  it('permite sair sem perguntar quando não há nada a perder ou após concluir', () => {
    const saida = TestBed.inject(SaidaDaRetificacao);
    expect(saida.confirmar()).toBe(true);
    ato.set(true);
    envio.set('concluido');
    expect(saida.confirmar()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });
  it.each(['data', 'configuração do arquivo', 'incompleta', 'ato', 'arquivo', 'ciclo', 'enviando'])(
    'pergunta quando há %s',
    (caso) => {
      if (caso === 'data') alterada.set(true);
      if (caso === 'configuração do arquivo') arquivoCompleto.set(true);
      if (caso === 'incompleta') faltas.set(['inicio']);
      if (caso === 'ato') ato.set(true);
      if (caso === 'arquivo') arquivos.set(true);
      if (caso === 'ciclo') ciclos.set(['ciclo']);
      if (caso === 'enviando') envio.set('enviando');
      expect(TestBed.inject(SaidaDaRetificacao).confirmar()).toBe(false);
      expect(confirmar).toHaveBeenCalledWith(
        'A retificação que você preencheu ainda não foi publicada e não fica guardada. Sair mesmo assim?',
      );
    },
  );
  it('explica a perda quando falta permissão', () => {
    ato.set(true);
    permitido.set(false);
    TestBed.inject(SaidaDaRetificacao).confirmar();
    expect(confirmar).toHaveBeenCalledWith(
      'O que você preencheu será perdido: não é gravado nem passa para outra pessoa. Sair mesmo assim?',
    );
  });
  it('orienta a conferir publicações quando o envio não foi confirmado', () => {
    envio.set('naoConfirmado');
    permitido.set(false);
    TestBed.inject(SaidaDaRetificacao).confirmar();
    expect(confirmar).toHaveBeenCalledWith(
      'A retificação pode ter sido gravada. Confira em Publicações antes de enviar outra. Sair mesmo assim?',
    );
  });
});
