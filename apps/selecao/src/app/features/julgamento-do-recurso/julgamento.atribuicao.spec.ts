import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDeSaida } from '../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { JulgamentoPage } from './julgamento.page';

const URL = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j';
const julgamento = {
  numeroInscricao: '123',
  analiseContestada: { nome: 'Documentos' },
  fimDoPrazoDeRecurso: '2026-12-01T12:00:00Z',
  situacao: { codigo: 'AGUARDANDO_FIM_DO_PRAZO', rotulo: 'Aguardando' },
  decididoPorUmaPessoa: true,
  atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: false },
};

describe('atribuição na página do julgamento', () => {
  it('apresenta uma recusa no diálogo e avisa sobre a escolha não enviada', async () => {
    TestBed.configureTestingModule({
      imports: [JulgamentoPage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: AuthService, useValue: { sessaoEncerrada: signal(false) } },
        {
          provide: CapacidadesNaBancaDoProcesso,
          useValue: {
            capacidadesDe: () => ({
              estado: 'lida',
              capacidades: {
                ...SEM_CAPACIDADES,
                bancasDeRecurso: [{ faseId: 'f', bancaId: 'b', podePresidir: true }],
              },
            }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(JulgamentoPage);
    const http = TestBed.inject(HttpTestingController);
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    fixture.componentRef.setInput('id', 'p');
    fixture.componentRef.setInput('faseId', 'f');
    fixture.componentRef.setInput('bancaId', 'b');
    fixture.componentRef.setInput('julgamentoId', 'j');
    const propagar = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      TestBed.tick();
      fixture.detectChanges();
    };
    const host = fixture.nativeElement as HTMLElement;
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    [...host.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Passar a outra pessoa'))
      ?.click();
    await propagar();
    http
      .expectOne(`${URL}/pessoas-que-podem-receber`)
      .flush([{ designacaoId: 'd', nome: null, funcao: { codigo: 'M', rotulo: 'Membro' } }]);
    await propagar();
    const escolha = host.querySelector<HTMLSelectElement>('#pessoa-que-recebe');
    const justificativa = host.querySelector<HTMLTextAreaElement>('ui-textarea textarea');
    if (!escolha || !justificativa) throw new Error('Campos ausentes');
    escolha.value = 'd';
    escolha.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalled();
    justificativa.value = 'A pessoa que recebe tem experiência';
    justificativa.dispatchEvent(new Event('input'));
    [...host.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Confirmar atribuição'))
      ?.click();
    http.expectOne(`${URL}/atribuicoes`).flush(
      { code: 'uniplus.validacao', title: 'Não foi possível passar para membro', status: 422 },
      {
        status: 422,
        statusText: 'Erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    const avisos = [...host.querySelectorAll('[role="status"]')].filter((p) =>
      p.textContent?.includes('Não foi possível passar para membro'),
    );
    expect(avisos).toHaveLength(1);
    expect(avisos[0]?.id).toBe('aviso-da-atribuicao-dialogo');
    expect(fixture.componentInstance.confirmarSaida()).toBe(false);
    http.verify();
  });
});
