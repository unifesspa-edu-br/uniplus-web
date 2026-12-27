import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { PropostaComponent } from './proposta.component';

describe('Preenchimento e recusas das notas', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [PropostaComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function preparar() {
    const fixture = TestBed.createComponent(PropostaComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('julgamento', {
      situacao: { codigo: 'PRONTO_PARA_JULGAR' },
      minhaParticipacao: { conduz: true },
      decididoPorUmaPessoa: false,
      proposta: null,
      edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
    });
    fixture.detectChanges();
    return fixture;
  }

  function preencher(host: HTMLElement, seletor: string, valor: string): void {
    const campo = host.querySelector<HTMLInputElement>(seletor);
    if (!campo) throw new Error(`Campo ausente: ${seletor}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('change'));
  }

  function clicar(host: HTMLElement, texto: string): void {
    const botao = [...host.querySelectorAll('button')].find((item) =>
      item.textContent?.includes(texto),
    );
    if (!botao) throw new Error(`Botão ausente: ${texto}`);
    botao.click();
  }

  it('restaura a nota digitada ou o campo vazio ao voltar para presente', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    for (const valor of ['', '652,3']) {
      preencher(host, '#nota-0', valor);
      preencher(host, '#situacao-0', 'AUSENTE');
      fixture.detectChanges();
      expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe('0');
      preencher(host, '#situacao-0', 'PRESENTE');
      fixture.detectChanges();
      expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe(valor);
    }
  });

  it('mantém cada recusa na linha enviada ao retirar outra linha', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    for (const [indice, area] of ['REDACAO', 'MATEMATICA'].entries()) {
      preencher(host, `#edicao-${indice}`, '2025');
      preencher(host, `#area-${indice}`, area);
      preencher(host, `#nota-${indice}`, '650');
    }
    clicar(host, 'Registrar proposta');
    TestBed.inject(HttpTestingController)
      .expectOne((pedido) => pedido.url.endsWith('/propostas'))
      .flush(
        {
          title: 'Recusa',
          status: 422,
          code: 'uniplus.selecao.recurso.nota_invalida',
          errors: [
            { field: 'notas[0].nota', code: 'primeira', message: 'Primeira recusa' },
            { field: 'notas[1].nota', code: 'segunda', message: 'Segunda recusa' },
          ],
        },
        {
          status: 422,
          statusText: 'Erro',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.querySelector('#erro-nota-0')?.textContent).toContain('Primeira recusa');
    expect(host.querySelector('#erro-nota-1')?.textContent).toContain('Segunda recusa');
    clicar(host, 'Retirar nota 1');
    fixture.detectChanges();
    expect(host.querySelector('#erro-nota-0')?.textContent).toContain('Segunda recusa');
    expect(host.textContent).not.toContain('Primeira recusa');
  });
});
