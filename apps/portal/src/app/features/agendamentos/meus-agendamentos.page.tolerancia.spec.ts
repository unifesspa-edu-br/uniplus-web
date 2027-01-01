import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FormaDaSessaoCodigo, type SessaoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';

import { AgendamentosService } from './agendamentos.service';
import { MeusAgendamentosPage } from './meus-agendamentos.page';
import { sessaoNaAgenda } from './sessao-na-agenda';

const SESSAO: SessaoDaInscricaoDto = {
  nomeDaEtapa: 'Entrevista',
  inicio: '2027-02-03T17:00:00Z',
  termino: '2027-02-03T17:30:00Z',
  forma: { codigo: FormaDaSessaoCodigo.PRESENCIAL, rotulo: 'Presencial' },
  local: 'Sala 1',
};

describe('Tolerância de atraso nos agendamentos', () => {
  it.each([
    [10, '10 minutos'],
    [1, '1 minuto'],
    [0, 'Sem tolerância de atraso'],
    [null, null],
    [undefined, null],
  ])('apresenta o texto da tolerância %s na agenda', (tolerancia, esperado) => {
    const sessao = { ...SESSAO, toleranciaDeAtrasoDaPessoaCandidataEmMinutos: tolerancia };

    expect(sessaoNaAgenda(sessao, 'Processo A', 'a').tolerancia).toBe(esperado);
  });

  it.each([
    [10, '10 minutos'],
    [0, 'Sem tolerância de atraso'],
    [null, null],
  ])('apresenta a tolerância %s quando informada', async (tolerancia, esperado) => {
    const sessao = { ...SESSAO, toleranciaDeAtrasoDaPessoaCandidataEmMinutos: tolerancia };
    const agenda = {
      sessoes: [sessaoNaAgenda(sessao, 'Processo A', 'a')],
      processosSemResposta: [],
    };
    TestBed.configureTestingModule({
      imports: [MeusAgendamentosPage],
      providers: [provideRouter([])],
    });
    TestBed.overrideComponent(MeusAgendamentosPage, {
      set: {
        providers: [{ provide: AgendamentosService, useValue: { consultar: () => of(agenda) } }],
      },
    });
    const pagina = TestBed.createComponent(MeusAgendamentosPage);
    pagina.detectChanges();
    await pagina.whenStable();
    pagina.detectChanges();

    const dados = Array.from((pagina.nativeElement as HTMLElement).querySelectorAll('dt'));
    const rotulo = dados.find((dado) => dado.textContent?.trim() === 'Tolerância de atraso');
    expect(rotulo?.nextElementSibling?.textContent?.trim() ?? null).toBe(esperado);
  });
});
