import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { PropostaComponent } from './proposta.component';

const julgamento = {
  situacao: { codigo: 'PRONTO_PARA_JULGAR' },
  minhaParticipacao: { conduz: true },
  decididoPorUmaPessoa: false,
  proposta: null,
  edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
};

describe('Proposta de julgamento por uma pessoa', () => {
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
    fixture.componentRef.setInput('julgamento', julgamento);
    fixture.detectChanges();
    return fixture;
  }

  function preencher(host: HTMLElement, seletor: string, valor: string) {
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

  it('mantém a proposta registrada visível quando não pode registrar', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo: 'COM_VOCE' } },
    });
    fixture.detectChanges();
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#nota-0', '600');
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      situacao: { codigo: 'DECIDIDO' },
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo: 'COM_OUTRA_PESSOA' } },
      proposta: {
        numero: 42,
        registradaEm: '2026-12-03T12:00:00Z',
        melhora: true,
        notas: [
          {
            edicaoCodigo: '2025',
            areaCodigo: 'REDACAO',
            situacao: { rotulo: 'Presente' },
            nota: 700,
          },
        ],
      },
    });
    fixture.detectChanges();
    expect(host.textContent).toContain('42');
    expect(host.textContent).toContain('03/12/2026');
    expect(host.textContent).toContain('Sim');
    expect(host.textContent).toContain('2025 — Redação');
    expect(host.textContent).toContain('Nota proposta: 700 (Presente)');
    expect(host.querySelector('sel-escritos-por-copiar')?.textContent).toContain('600');
    expect(host.querySelector('sel-editor-de-notas')).toBeNull();
    expect(host.querySelector('ui-confirm-dialog')).toBeNull();
    expect(host.textContent).not.toContain('Registrar proposta');
  });

  it('envia uma proposta com nota uma vez e repete o corpo e a chave após falha de rede', async () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo: 'COM_VOCE' } },
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'MATEMATICA');
    preencher(host, '#nota-0', '652,3');
    clicar(host, 'Registrar proposta');
    clicar(host, 'Registrar proposta');
    const http = TestBed.inject(HttpTestingController);
    const url =
      '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/propostas';
    const primeiro = http.expectOne(url);
    expect(primeiro.request.body).toEqual({
      notas: [
        { edicaoCodigo: '2025', areaCodigo: 'MATEMATICA', situacao: 'PRESENTE', nota: 652.3 },
      ],
    });
    const chave = primeiro.request.headers.get('Idempotency-Key');
    expect(chave).toBeTruthy();
    primeiro.error(new ProgressEvent('error'));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    const segundo = http.expectOne(url);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    segundo.flush({ id: 'nova', melhora: true });
    await new Promise((resolve) => setTimeout(resolve));
  });
});
