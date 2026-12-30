import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  QuemEscolheABancaDoRecursoCodigo,
  TipoMotivoDeDecisaoCodigo,
  type RecursoSemBancaDto,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { IndicacaoDaBancaDoRecursoComponent } from './indicacao-da-banca-do-recurso.component';

const recurso: RecursoSemBancaDto = {
  processoId: 'p',
  julgamentoId: 'j',
  numeroInscricao: '123',
  recebidoEm: '2027-01-01T00:00:00Z',
  contestado: {
    fase: { id: 'f', nome: 'Fase' },
    tipoDeDecisao: { codigo: TipoMotivoDeDecisaoCodigo.HETEROIDENTIFICACAO, rotulo: 'Resultado' },
  },
  acoes: ['INDICAR_BANCA'],
  quemEscolheABanca: { codigo: QuemEscolheABancaDoRecursoCodigo.UNIDADE, rotulo: 'Unidade' },
  bancaDoParecer: { bancaId: 'parecer', nome: null, numero: 1 },
  bancas: [
    { bancaId: 'parecer', nome: null, numero: 1, podeReceber: true },
    {
      bancaId: 'apta',
      nome: 'Banca apta',
      numero: 2,
      podeReceber: true,
      periodosDeTrabalho: [
        { numeroDaChamada: 1, iniciaEm: '2027-01-01T12:00:00Z', terminaEm: '2027-01-01T14:00:00Z' },
      ],
    },
    { bancaId: 'outra', nome: 'Outra banca', numero: 3, podeReceber: false },
  ],
};

describe('Indicação da banca do recurso', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );

  async function abrir(item = recurso) {
    const fixture = TestBed.createComponent(IndicacaoDaBancaDoRecursoComponent);
    fixture.componentRef.setInput('recurso', item);
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('descricao', 'inscrição 123');
    fixture.detectChanges();
    await esperarUmTurno();
    const pedido = TestBed.inject(HttpTestingController).expectOne(
      '/api/selecao/processos-seletivos/p/fases/f/analises-com-bancas',
    );
    return { fixture, pedido, host: fixture.nativeElement as HTMLElement };
  }

  it('mostra integrantes apenas da banca elegível que não deu o parecer', async () => {
    const { fixture, pedido, host } = await abrir();
    pedido.flush({
      analises: [
        {
          bancas: [
            {
              bancaId: 'parecer',
              integrantes: [{ nome: 'Pessoa do parecer', funcao: { codigo: 'INTEGRANTE' } }],
            },
            {
              bancaId: 'apta',
              integrantes: [{ nome: 'Pessoa da banca apta', funcao: { codigo: 'INTEGRANTE' } }],
            },
            {
              bancaId: 'outra',
              integrantes: [{ nome: 'Pessoa da outra banca', funcao: { codigo: 'INTEGRANTE' } }],
            },
          ],
        },
      ],
    });
    await esperarUmTurno();
    fixture.detectChanges();
    expect(host.textContent).toContain('Pessoa da banca apta');
    expect(host.textContent).not.toContain('Pessoa do parecer');
    expect(host.textContent).not.toContain('Pessoa da outra banca');
    expect(host.textContent).toContain('Não pode receber este recurso');
    expect(host.querySelectorAll('input[type=radio]')).toHaveLength(2);
  });

  it('informa falha da consulta sem mostrar integrantes', async () => {
    const { fixture, pedido, host } = await abrir();
    pedido.flush({}, { status: 500, statusText: 'Erro' });
    await esperarUmTurno();
    fixture.detectChanges();
    expect(host.textContent).toContain('Não foi possível consultar os integrantes');
    expect(host.textContent).not.toContain('Integrantes:');
  });

  it('permite escolher a única banca elegível e emite após confirmar', async () => {
    const { fixture, pedido, host } = await abrir({ ...recurso, bancas: [recurso.bancas[1]] });
    pedido.flush({ analises: [] });
    await esperarUmTurno();
    fixture.detectChanges();
    const emitir = vi.fn();
    fixture.componentInstance.confirmar.subscribe(emitir);
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Continuar'))
      ?.click();
    fixture.detectChanges();
    expect(emitir).not.toHaveBeenCalled();
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Confirmar'))
      ?.click();
    expect(emitir).toHaveBeenCalledWith('apta');
  });

  it('mostra banca inapta quando a escolha é do sistema', async () => {
    const { fixture, pedido, host } = await abrir({
      ...recurso,
      quemEscolheABanca: { codigo: QuemEscolheABancaDoRecursoCodigo.SISTEMA, rotulo: 'Sistema' },
    });
    pedido.flush({ analises: [] });
    await esperarUmTurno();
    fixture.detectChanges();
    expect(host.textContent).toContain('Outra banca');
    expect(host.textContent).toContain('Não pode receber este recurso');
    expect(host.querySelectorAll('input[type=radio]')).toHaveLength(2);
  });
});
