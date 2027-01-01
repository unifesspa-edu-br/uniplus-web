import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { PropostaComponent } from './proposta.component';

const URL =
  '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/propostas';
const JULGAMENTO = {
  situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
  minhaParticipacao: { conduz: true },
  decididoPorUmaPessoa: false,
  proposta: null,
  ultimaDevolucao: { justificativa: 'Justificativa fictícia', devolvidaEm: '2026-12-02T12:00:00Z' },
};

describe('PropostaComponent', () => {
  const preparar = () => {
    const fixture = TestBed.createComponent(PropostaComponent);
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
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify();
  });

  it('mostra a proposta e a última devolução', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      proposta: { numero: 2, registradaEm: '2026-12-03T12:00:00Z', melhora: true },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Justificativa fictícia');
    expect(fixture.nativeElement.textContent).toContain('03/12/2026');
    expect(fixture.nativeElement.textContent).toContain('Sim');
  });

  it('confirma a substituição e não envia se a pessoa recusar', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO, proposta: { numero: 1 } });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog').textContent).toContain('votos');
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-cancel"]').click();
    TestBed.inject(HttpTestingController).expectNone(URL);
  });

  it('envia uma vez e atualiza após sucesso', async () => {
    const fixture = preparar();
    const saida = vi.fn();
    fixture.componentInstance.atualizar.subscribe(saida);
    const botao = fixture.nativeElement.querySelector('button');
    botao.click();
    fixture.detectChanges();
    botao.click();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-proposta');
    const pedido = TestBed.inject(HttpTestingController).expectOne(URL);
    expect(pedido.request.body).toEqual({});
    pedido.flush({ id: 'nova', melhora: true });
    await atualizar();
    expect(saida).toHaveBeenCalledOnce();
    expect(fixture.componentInstance['mensagem']()).toContain('registrada');
  });

  it('repete com a mesma chave após falha incerta', async () => {
    const fixture = preparar();
    const http = TestBed.inject(HttpTestingController);
    const botao = fixture.nativeElement.querySelector('button');
    botao.click();
    const primeiro = http.expectOne(URL);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush(
      { code: 'uniplus.erro', title: 'Falha', status: 500 },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await atualizar();
    botao.click();
    const segundo = http.expectOne(URL);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    segundo.flush({ id: 'nova', melhora: false });
    await atualizar();
  });

  it.each([403, 404, 409, 422])('mostra a recusa %s e atualiza', async (status) => {
    const fixture = preparar();
    const atualizarJulgamento = vi.fn();
    const semAcesso = vi.fn();
    fixture.componentInstance.atualizar.subscribe(atualizarJulgamento);
    fixture.componentInstance.semAcesso.subscribe(semAcesso);
    fixture.nativeElement.querySelector('button').click();
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(
        {
          code: 'uniplus.selecao.recurso.proposta_mudou',
          title: 'Recusa',
          detail: 'Mensagem da API',
          status,
        },
        { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await atualizar();
    expect(fixture.componentInstance['mensagem']()).toBe('Mensagem da API');
    expect(atualizarJulgamento).toHaveBeenCalledOnce();
    expect(semAcesso).toHaveBeenCalledTimes(status === 403 || status === 404 ? 1 : 0);
  });

  it('mantém o botão alcançável quando o julgamento não está pronto', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      situacao: { codigo: 'AGUARDANDO_FIM_DO_PRAZO' },
    });
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector('button');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-proposta');
    botao.click();
    TestBed.inject(HttpTestingController).expectNone(URL);
  });

  it.each([
    { minhaParticipacao: { conduz: false }, decididoPorUmaPessoa: false },
    { minhaParticipacao: { conduz: true }, decididoPorUmaPessoa: true },
  ])('não oferece o registro fora da condução em votação', (participacao) => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO, ...participacao });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('envia após a confirmação da substituição', async () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO, proposta: { numero: 1 } });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]').click();
    TestBed.inject(HttpTestingController).expectOne(URL).flush({ id: 'nova', melhora: false });
    await atualizar();
    expect(fixture.componentInstance['mensagem']()).toBe('Proposta registrada.');
  });
});
