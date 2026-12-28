import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { VotoComponent } from './voto.component';

const URL =
  '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/propostas/a/votos';
const JULGAMENTO = {
  decididoPorUmaPessoa: false,
  proposta: { id: 'a' },
  minhaParticipacao: { podeVotar: true, voto: { codigo: 'FAVORAVEL', rotulo: 'Favorável' } },
  votacao: { votosNecessarios: 3, votosRegistrados: 2, faltam: 1, placar: null },
};

describe('VotoComponent', () => {
  const preparar = () => {
    const fixture = TestBed.createComponent(VotoComponent);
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
      imports: [VotoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it.each([
    [1, 'Votos que faltam', '1'],
    [0, 'Situação dos votos', 'Mínimo de votos alcançado'],
  ])('mostra a situação para %i votos por registrar', (faltam, rotulo, valor) => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      votacao: { ...JULGAMENTO.votacao, faltam },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(rotulo);
    expect(fixture.nativeElement.textContent).toContain(valor);
    expect(fixture.nativeElement.textContent).not.toContain('Falta o voto da presidência');
  });

  it('mostra as quantidades e apenas o próprio voto; o placar depende da resposta', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Votos necessários');
    expect(host.textContent).toContain('2');
    expect(host.textContent).toContain('1');
    expect(host.textContent).toContain('Favorável');
    expect(host.textContent).not.toContain('Placar');
    expect(host.textContent).not.toContain('Outra pessoa');
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      votos: [{ nome: 'Outra pessoa' }],
      votacao: {
        ...JULGAMENTO.votacao,
        placar: { sentido: { rotulo: 'Desfavorável' }, favoraveis: 1, desfavoraveis: 2 },
      },
    });
    fixture.detectChanges();
    expect(host.textContent).toContain('Placar');
    expect(host.textContent).toContain('2 desfavoráveis');
    expect(host.textContent).not.toContain('Outra pessoa');
  });

  it('mostra o mínimo alcançado mesmo quando há impedimento ao encerramento', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      votacao: { ...JULGAMENTO.votacao, faltam: 0 },
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        impedimentosDoEncerramento: [
          {
            codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
            mensagem: 'Aguarde os votos que faltam.',
          },
        ],
      },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mínimo de votos alcançado');
    expect(fixture.nativeElement.textContent).not.toContain('Falta o voto da presidência');
    expect(fixture.nativeElement.textContent).not.toContain('Votos que faltam');
  });

  it('mantém a contagem quando há unanimidade e não há impedimento', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: true,
        impedimentosDoEncerramento: [],
      },
      votacao: {
        ...JULGAMENTO.votacao,
        faltam: 0,
        placar: { sentido: { rotulo: 'Favorável' }, favoraveis: 2, desfavoraveis: 0 },
      },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mínimo de votos alcançado');
    expect(fixture.nativeElement.textContent).not.toContain('Votos que faltam');
    expect(fixture.nativeElement.textContent).not.toContain('Falta o voto da presidência');
  });

  it('exige escolha e confirmação, impede envio duplo e atualiza após sucesso', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const atualizarJulgamento = vi.fn();
    fixture.componentInstance.atualizar.subscribe(atualizarJulgamento);
    expect(host.querySelector('input:checked')).toBeNull();
    host.querySelector('button')?.click();
    http.expectNone(URL);
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    host.querySelector('button')?.click();
    fixture.detectChanges();
    expect(host.querySelector('dialog')?.textContent).toContain('favorável');
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    fixture.detectChanges();
    host.querySelector('button')?.click();
    expect(host.querySelector('button')?.getAttribute('aria-describedby')).toBe('motivo-voto');
    const pedido = http.expectOne(URL);
    expect(pedido.request.body).toEqual({ sentido: 'FAVORAVEL' });
    pedido.flush({ id: 'v', votacaoEncerrada: false });
    await atualizar();
    expect(atualizarJulgamento).toHaveBeenCalledOnce();
    expect(host.textContent).toContain('Voto registrado.');
  });

  it('repete o mesmo sentido e chave após falha incerta', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    host.querySelector('button')?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    const primeiro = http.expectOne(URL);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush(
      { title: 'Falha', status: 500 },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await atualizar();
    expect(host.querySelector('fieldset')?.disabled).toBe(true);
    host.querySelector('button')?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    const segundo = http.expectOne(URL);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(segundo.request.body).toEqual({ sentido: 'FAVORAVEL' });
    segundo.flush({ id: 'v', votacaoEncerrada: false });
    await atualizar();
  });

  it.each([403, 404, 409, 422])('exibe a recusa %s e solicita releitura', async (status) => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const atualizarJulgamento = vi.fn();
    const semAcesso = vi.fn();
    fixture.componentInstance.atualizar.subscribe(atualizarJulgamento);
    fixture.componentInstance.semAcesso.subscribe(semAcesso);
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.detectChanges();
    host.querySelector('button')?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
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
    expect(host.textContent).toContain('Mensagem da API');
    expect(atualizarJulgamento).toHaveBeenCalledOnce();
    expect(semAcesso).toHaveBeenCalledTimes(status === 403 || status === 404 ? 1 : 0);
  });

  it('descarta a escolha quando muda a proposta', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLInputElement>('input')?.click();
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO, proposta: { id: 'outra' } });
    fixture.detectChanges();
    expect(host.querySelector('input:checked')).toBeNull();
    expect(host.textContent).toContain('A proposta mudou. Escolha o voto de novo.');
  });

  it.each([
    { ...JULGAMENTO, minhaParticipacao: { podeVotar: false, voto: null } },
    { ...JULGAMENTO, decididoPorUmaPessoa: true },
    { ...JULGAMENTO, proposta: null },
  ])('não oferece votação sem autorização ou proposta em banca por votação', (julgamento) => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', julgamento);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('ui-confirm-dialog')).toBeNull();
    expect(fixture.nativeElement.querySelector('fieldset')).toBeNull();
  });
});
