import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { ConducaoComponent } from './conducao.component';

const BASE =
  '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/propostas/a';
const JULGAMENTO = {
  decididoPorUmaPessoa: false,
  situacao: { codigo: 'PRONTO_PARA_JULGAR' },
  proposta: { id: 'a' },
  minhaParticipacao: { podeEncerrar: true, conduz: true, impedimentosDoEncerramento: [] },
};

describe('ConducaoComponent — recusa com causas', () => {
  const preparar = () => {
    const fixture = TestBed.createComponent(ConducaoComponent);
    fixture.componentRef.setInput('julgamento', JULGAMENTO);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.detectChanges();
    return fixture;
  };
  const atualizar = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  };
  const clicar = (host: HTMLElement, texto: string) => {
    [...host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === texto)
      ?.click();
  };
  const preencher = (host: HTMLElement, texto: string) => {
    const campo = host.querySelector('textarea');
    if (!campo) throw new Error('Campo de justificativa ausente.');
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
  };
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [ConducaoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('mostra o detalhe da raiz quando a causa não tem campo', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    preencher(host, 'Justificativa fictícia');
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    host.querySelectorAll<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')[1]?.click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${BASE}/devolucao`)
      .flush(
        {
          status: 422,
          title: 'Título da recusa',
          code: 'uniplus.selecao.recurso.justificativa_invalida',
          detail: 'Detalhe da raiz',
          errors: [{ code: 'uniplus.selecao.recurso.causa_geral', message: 'Causa sem campo' }],
        },
        {
          status: 422,
          statusText: 'Recusa',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await atualizar();
    fixture.detectChanges();
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Detalhe da raiz');
    expect(host.querySelector('[role="status"]')?.textContent).not.toContain('Título da recusa');
    expect(host.querySelector('#recusa-devolucao')?.textContent).not.toContain('Causa sem campo');
  });
});
