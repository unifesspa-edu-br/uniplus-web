import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { PropostaComponent } from './proposta.component';

const URL =
  '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/propostas';
const julgamento = {
  situacao: { codigo: 'PRONTO_PARA_JULGAR' },
  minhaParticipacao: { conduz: true },
  decididoPorUmaPessoa: false,
  proposta: null,
  edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
};

describe('Notas na proposta', () => {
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

  it('envia a nota e repete o mesmo corpo após resposta incerta', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'MATEMATICA');
    preencher(host, '#nota-0', '652,3');
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    const http = TestBed.inject(HttpTestingController);
    const primeiro = http.expectOne(URL);
    expect(primeiro.request.body).toEqual({
      notas: [
        { edicaoCodigo: '2025', areaCodigo: 'MATEMATICA', situacao: 'PRESENTE', nota: 652.3 },
      ],
    });
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush(
      { title: 'Falha', status: 500 },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    preencher(host, '#nota-0', '700');
    clicar(host, 'Registrar proposta');
    const segundo = http.expectOne(URL);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush({ id: 'nova', melhora: true });
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe('700');
  });

  it('fixa zero para ausência e descarta as linhas ao mudar de julgamento', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#situacao-0', 'AUSENTE');
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe('0');
    expect(host.querySelector<HTMLInputElement>('#nota-0')?.readOnly).toBe(true);
    fixture.componentRef.setInput('julgamentoId', 'outro');
    fixture.detectChanges();
    expect(host.querySelector('#nota-0')).toBeNull();
  });

  it('retira a nota enviada ao confirmar o registro', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'MATEMATICA');
    preencher(host, '#nota-0', '652,3');
    clicar(host, 'Registrar proposta');
    TestBed.inject(HttpTestingController).expectOne(URL).flush({ id: 'nova', melhora: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.querySelector('#nota-0')).toBeNull();
  });

  it('mantém o preenchimento e mostra juntas as recusas da API nos campos', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'MATEMATICA');
    preencher(host, '#nota-0', '652,3');
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(
        {
          code: 'uniplus.selecao.recurso.conflito_do_inep',
          title: 'Recusa',
          detail: 'Conflito informado pela API',
          status: 422,
          errors: [
            { field: 'notas[0].nota', code: 'nota_invalida', message: 'Nota recusada' },
            { field: 'notas[0].areaCodigo', code: 'area_invalida', message: 'Área recusada' },
          ],
        },
        {
          status: 422,
          statusText: 'Erro',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(host.querySelector('#erro-nota-0')?.textContent).toContain('Nota recusada');
    expect(host.querySelector('#erro-area-0')?.textContent).toContain('Área recusada');
    expect(host.textContent).toContain('Conflito informado pela API');
    fixture.componentRef.setInput('julgamento', { ...julgamento });
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe('652,3');
  });

  it('mostra o que falta preencher ao tentar registrar', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    fixture.detectChanges();
    expect(host.querySelector('#erro-edicao-0')?.textContent).toContain('Selecione a edição.');
    expect(host.querySelector('#erro-nota-0')?.textContent).toContain('Informe uma nota');
    expect(host.querySelector('#nota-0')?.getAttribute('aria-invalid')).toBe('true');
    TestBed.inject(HttpTestingController).expectNone(URL);
  });

  it('recusa área repetida e permite retirar uma linha', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    for (const i of [0, 1]) {
      preencher(host, `#edicao-${i}`, '2025');
      preencher(host, `#area-${i}`, 'REDACAO');
      preencher(host, `#nota-${i}`, '600');
    }
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    fixture.detectChanges();
    expect(host.textContent).toContain('Esta área já foi informada nesta edição.');
    TestBed.inject(HttpTestingController).expectNone(URL);
    clicar(host, 'Retirar nota 2');
    fixture.detectChanges();
    expect(host.querySelector('#nota-1')).toBeNull();
  });

  it('mostra as notas da proposta vigente quando a edição aceita nota', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      proposta: {
        numero: 1,
        registradaEm: '2026-12-03T12:00:00Z',
        melhora: true,
        notas: [
          {
            edicaoCodigo: '2025',
            areaCodigo: 'REDACAO',
            situacao: { codigo: 'AUSENTE', rotulo: 'Ausente' },
            nota: 0,
          },
        ],
      },
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain('2025 — Redação —');
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain(
      'Nota atual: não informada',
    );
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain(
      'Nota proposta: 0 (Ausente)',
    );
    expect(host.querySelector('sel-editor-de-notas')).not.toBeNull();
  });

  it('mostra as notas propostas sem permitir edição quando não há edições aceitas', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: null,
      proposta: {
        numero: 1,
        melhora: true,
        notas: [
          {
            edicaoCodigo: '2025',
            areaCodigo: 'REDACAO',
            situacao: { codigo: 'AUSENTE', rotulo: 'Ausente' },
            nota: 0,
          },
        ],
      },
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Notas corrigidas');
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain('2025 — Redação —');
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain(
      'Nota atual: não informada',
    );
    expect(host.querySelector('.nota-corrigida')?.textContent).toContain(
      'Nota proposta: 0 (Ausente)',
    );
    expect(host.querySelector('sel-editor-de-notas')).toBeNull();
  });

  it('mostra a mensagem do impedimento das notas', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: null,
      impedimentoDasNotas: { mensagem: 'As notas não estão disponíveis.' },
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('As notas não estão disponíveis.');
    expect(host.querySelector('sel-editor-de-notas')).toBeNull();
  });

  it('exige as cinco áreas e associa o erro à edição', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: true }],
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'REDACAO');
    preencher(host, '#nota-0', '650');
    clicar(host, 'Registrar proposta');
    fixture.detectChanges();
    expect(host.querySelector('#erro-edicao-0')?.textContent).toContain('Informe as cinco áreas');
    expect(host.querySelector('#edicao-0')?.getAttribute('aria-describedby')).toBe('erro-edicao-0');
    expect(host.querySelector('#edicao-0')?.getAttribute('aria-invalid')).toBe('true');
    TestBed.inject(HttpTestingController).expectNone(URL);
  });

  it('guarda a nota quando a edição deixa de ser aceita e a mostra quando volta', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#nota-0', '650');
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: null,
    });
    fixture.detectChanges();
    expect(host.querySelector('#nota-0')).toBeNull();
    expect(host.textContent).toContain('não serão enviadas');
    fixture.componentRef.setInput('julgamento', julgamento);
    fixture.detectChanges();
    expect(host.querySelector<HTMLInputElement>('#nota-0')?.value).toBe('650');
  });

  it('não envia uma nota cuja edição deixou de ser aceita', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#nota-0', '650');
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: null,
    });
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    const pedido = TestBed.inject(HttpTestingController).expectOne(URL);
    expect(pedido.request.body).toEqual({});
    pedido.flush({ id: 'nova', melhora: true });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.textContent).toContain('não foram enviadas');
  });

  it('repete o envio sem confirmação mesmo quando a edição deixa de ser aceita', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Acrescentar nota');
    fixture.detectChanges();
    preencher(host, '#edicao-0', '2025');
    preencher(host, '#area-0', 'REDACAO');
    preencher(host, '#nota-0', '650');
    clicar(host, 'Registrar proposta');
    const http = TestBed.inject(HttpTestingController);
    const primeiro = http.expectOne(URL);
    primeiro.flush(
      { title: 'Falha', status: 500 },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await fixture.whenStable();
    fixture.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: null,
    });
    fixture.detectChanges();
    clicar(host, 'Registrar proposta');
    const repetido = http.expectOne(URL);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    repetido.flush({ id: 'nova', melhora: true });
    await fixture.whenStable();
  });
});
