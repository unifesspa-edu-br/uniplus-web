import { TestBed } from '@angular/core/testing';
import type { PresencaNaSessaoDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it, vi } from 'vitest';

import { linhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas } from './marcacao-de-pessoas';
import { ParticipantesDaSessaoComponent } from './participantes-da-sessao.component';
import { ACOES, sessaoPorVideo, sessaoPresencial } from './sessoes-da-banca.testing';

function mostrar(sessao: SessaoAgendadaDto): string {
  TestBed.configureTestingModule({
    providers: [
      { provide: MarcacaoDePessoas, useValue: { marcada: () => false, cheia: () => false } },
    ],
  });
  const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
  fixture.componentRef.setInput('linha', linhaDaSessao(sessao, []));
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

function comPresenca(presenca: PresencaNaSessaoDto): SessaoAgendadaDto {
  const sessao = sessaoPorVideo();
  return { ...sessao, participantes: [{ ...sessao.participantes[0], presenca }] };
}

describe('presença dos participantes da sessão', () => {
  it('permite desmarcar pessoa quando a sessão não oferece mais ações', () => {
    const marcacao = {
      marcada: (id: string) => id === 'v1',
      cheia: () => false,
      alternar: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: MarcacaoDePessoas, useValue: marcacao }],
    });
    const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
    fixture.componentRef.setInput('linha', linhaDaSessao(sessaoPresencial(), []));
    fixture.componentRef.setInput('podeAgendar', true);
    fixture.detectChanges();
    const caixas = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      'input',
    );
    expect(caixas).toHaveLength(1);
    expect(caixas[0].checked).toBe(true);
    caixas[0].click();
    expect(marcacao.alternar).toHaveBeenCalledWith(expect.objectContaining({ convocacaoId: 'v1' }));
  });
  it('não oferece marcação para registrar falta em videoconferência ainda não iniciada', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MarcacaoDePessoas, useValue: { marcada: () => false, cheia: () => false } },
      ],
    });
    const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
    fixture.componentRef.setInput(
      'linha',
      linhaDaSessao(
        sessaoPorVideo({
          registrarPresenca: { permitida: true },
          registrarFalta: { permitida: false, motivo: 'A sessão ainda não começou.' },
        }),
        [],
      ),
    );
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('input')).toBeNull();
    expect(host.textContent).not.toContain('Ninguém pode sair desta sessão.');
  });
  it('quem registra falta marca em videoconferência mesmo sem poder remarcar', () => {
    const marcacao = { marcada: () => false, cheia: () => false, alternar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: MarcacaoDePessoas, useValue: marcacao }],
    });
    const sessao = sessaoPorVideo({
      registrarPresenca: { permitida: true },
      registrarFalta: { permitida: true },
    });
    const pessoa = {
      ...sessao.participantes[0],
      remarcar: { permitida: false, motivo: 'Não pode remarcar.', exigeMotivoDaRemarcacao: false },
    };
    const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
    fixture.componentRef.setInput(
      'linha',
      linhaDaSessao({ ...sessao, participantes: [pessoa] }, []),
    );
    fixture.detectChanges();
    const caixa = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input');
    expect(caixa?.getAttribute('aria-disabled')).toBeNull();
    caixa?.click();
    expect(marcacao.alternar).toHaveBeenCalledWith(
      expect.objectContaining({
        sessaoDeOrigem: expect.objectContaining({
          motivoParaPassarOuRemarcar: 'Não pode remarcar.',
          versaoDaSessao: sessao.versaoDaSessao,
        }),
      }),
    );
  });
  it('impede a escolha de pessoa que não pode ser remarcada e mostra o motivo', () => {
    const marcacao = { marcada: () => false, cheia: () => false, alternar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: MarcacaoDePessoas, useValue: marcacao }],
    });
    const sessao = sessaoPresencial({ acoes: ACOES });
    const pessoa = {
      ...sessao.participantes[0],
      remarcar: {
        permitida: false,
        motivo: 'A remarcação não é permitida.',
        exigeMotivoDaRemarcacao: false,
      },
    };
    const fixture = TestBed.createComponent(ParticipantesDaSessaoComponent);
    fixture.componentRef.setInput(
      'linha',
      linhaDaSessao({ ...sessao, participantes: [pessoa] }, []),
    );
    fixture.componentRef.setInput('podeAgendar', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const caixa = host.querySelector<HTMLInputElement>('input');
    if (!caixa) throw new Error('Não há caixa de seleção para a pessoa.');
    expect(caixa.getAttribute('aria-disabled')).toBe('true');
    expect(host.querySelector(`#${caixa.getAttribute('aria-describedby')}`)?.textContent).toContain(
      'A remarcação não é permitida.',
    );
    caixa.click();
    expect(marcacao.alternar).not.toHaveBeenCalled();
  });
  it.each(['Presente', 'Falta'])('mostra %s e a data do registro', (rotulo) => {
    const presenca: PresencaNaSessaoDto = {
      situacao: {
        codigo: rotulo.toUpperCase() as PresencaNaSessaoDto['situacao']['codigo'],
        rotulo,
      },
      registradaEm: '2027-02-04T12:15:00Z',
      corrigida: false,
    };

    const texto = mostrar(comPresenca(presenca));

    expect(texto).toContain(rotulo);
    expect(texto).toContain('Registrado em 04/02/2027, 09:15');
    expect(texto).not.toContain('Corrigido');
    expect(texto).not.toContain('Motivo:');
  });

  it('mostra o motivo e a correção quando informados', () => {
    const presenca: PresencaNaSessaoDto = {
      situacao: { codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Falta' },
      motivo: { id: 'm1', descricao: 'Não compareceu' },
      registradaEm: '2027-02-04T12:15:00Z',
      corrigida: true,
    };

    const texto = mostrar(comPresenca(presenca));

    expect(texto).toContain('Motivo: Não compareceu');
    expect(texto).toContain('Corrigido');
  });

  it('mostra ausência de registro quando a sessão informa a ação, mesmo indisponível', () => {
    const texto = mostrar(sessaoPorVideo({ registrarPresenca: { permitida: false } }));

    expect(texto).toContain('Sem registro');
  });

  it('não mostra presença quando não há registro nem ação na sessão', () => {
    const texto = mostrar(sessaoPorVideo());

    expect(texto).not.toMatch(/Presente|Falta|Sem registro|Registrado em|Corrigido|Motivo:/);
  });
});
