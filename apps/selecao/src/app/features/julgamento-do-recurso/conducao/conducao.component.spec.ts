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

describe('ConducaoComponent', () => {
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

  it('anuncia a mudança do motivo associado ao encerramento', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const estado = host.querySelector('#motivo-encerramento');
    expect(estado?.getAttribute('role')).toBe('status');
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: false,
        impedimentosDoEncerramento: [
          {
            codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
            mensagem: 'Aguarde os votos que faltam.',
          },
        ],
      },
    });
    fixture.detectChanges();
    expect(estado?.textContent).toContain('Falta o voto da presidência.');
    expect(host.querySelector('button')?.getAttribute('aria-describedby')).toBe(
      'motivo-encerramento',
    );
    fixture.componentRef.setInput('julgamento', JULGAMENTO);
    fixture.detectChanges();
    expect(estado?.textContent).not.toContain('Falta o voto da presidência.');
  });

  it('associa a recusa da justificativa ao campo e a retira ao editar', async () => {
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
          title: 'Recusa',
          code: 'uniplus.selecao.recurso.justificativa_invalida',
          errors: [{ field: 'justificativa', code: 'invalida', message: 'Justificativa recusada' }],
        },
        {
          status: 422,
          statusText: 'Recusa',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await atualizar();
    fixture.detectChanges();
    const campo = host.querySelector('textarea');
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
    expect(campo?.getAttribute('aria-describedby')).toContain('recusa-devolucao');
    expect(host.querySelector('#recusa-devolucao')?.textContent).toContain(
      'Justificativa recusada',
    );
    preencher(host, 'Outra justificativa');
    fixture.detectChanges();
    expect(host.querySelector('#recusa-devolucao')?.textContent).not.toContain(
      'Justificativa recusada',
    );
  });

  it('impede o encerramento e mostra todos os motivos da API', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: false,
        impedimentosDoEncerramento: [
          { codigo: 'a', mensagem: 'Falta uma pessoa.' },
          { codigo: 'b', mensagem: 'Faltam votos.' },
        ],
      },
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const botao = host.querySelector('button');
    if (!botao) throw new Error('Botão de encerramento ausente.');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-encerramento');
    expect(host.textContent).toContain('Falta uma pessoa. Faltam votos.');
    botao.click();
    fixture.detectChanges();
    expect(host.querySelector('dialog[open]')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone(`${BASE}/encerramento`);
  });

  it('informa que falta o voto da presidência no motivo do encerramento', () => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', {
      ...JULGAMENTO,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: false,
        impedimentosDoEncerramento: [
          {
            codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
            mensagem: 'Aguarde os votos que faltam.',
          },
        ],
      },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#motivo-encerramento')?.textContent).toContain(
      'Falta o voto da presidência.',
    );
  });

  it('informa a falta do voto da presidência na recusa do encerramento', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Encerrar votação');
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    TestBed.inject(HttpTestingController)
      .expectOne(`${BASE}/encerramento`)
      .flush(
        {
          code: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
          title: 'Recusa',
          detail: 'Aguarde os votos que faltam.',
          status: 409,
        },
        {
          status: 409,
          statusText: 'Recusa',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await atualizar();
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      'Falta o voto da presidência.',
    );
  });

  it.each(['impedida', 'pode encerrar', 'encerrada'])(
    'retira a recusa após releitura %s',
    async (situacao) => {
      const fixture = preparar();
      const host = fixture.nativeElement as HTMLElement;
      clicar(host, 'Encerrar votação');
      fixture.detectChanges();
      host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
      TestBed.inject(HttpTestingController)
        .expectOne(`${BASE}/encerramento`)
        .flush(
          { code: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar', status: 409 },
          {
            status: 409,
            statusText: 'Recusa',
            headers: { 'Content-Type': 'application/problem+json' },
          },
        );
      await atualizar();
      fixture.componentRef.setInput('julgamento', {
        ...JULGAMENTO,
        situacao: { codigo: situacao === 'encerrada' ? 'DECIDIDO' : 'PRONTO_PARA_JULGAR' },
        minhaParticipacao: {
          ...JULGAMENTO.minhaParticipacao,
          podeEncerrar: situacao === 'pode encerrar',
          impedimentosDoEncerramento:
            situacao === 'impedida'
              ? [
                  {
                    codigo: 'uniplus.selecao.banca.votos_insuficientes_para_encerrar',
                    mensagem: 'Aguarde.',
                  },
                ]
              : [],
        },
      });
      fixture.detectChanges();
      expect(host.querySelector('[role="status"]')?.textContent).not.toContain(
        'Falta o voto da presidência.',
      );
      expect(host.textContent?.includes('Falta o voto da presidência.')).toBe(
        situacao === 'impedida',
      );
    },
  );

  it('confirma o encerramento, evita envio repetido e apresenta a recusa da API', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const atualizarJulgamento = vi.fn();
    fixture.componentInstance.atualizar.subscribe(atualizarJulgamento);
    clicar(host, 'Encerrar votação');
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    fixture.detectChanges();
    clicar(host, 'Encerrar votação');
    const pedido = TestBed.inject(HttpTestingController).expectOne(`${BASE}/encerramento`);
    expect(pedido.request.body).toBeNull();
    pedido.flush(
      {
        code: 'banca.votos_insuficientes_para_encerrar',
        title: 'Recusa',
        detail: 'São necessários mais votos.',
        status: 409,
      },
      {
        status: 409,
        statusText: 'Recusa',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar();
    expect(host.textContent).toContain('São necessários mais votos.');
    expect(atualizarJulgamento).toHaveBeenCalledOnce();
  });

  it('exige justificativa válida e confirma que os votos deixam de valer', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    expect(host.textContent).toContain('Informe uma justificativa');
    preencher(host, '   ');
    clicar(host, 'Devolver proposta');
    preencher(host, 'a'.repeat(2001));
    fixture.detectChanges();
    expect(host.textContent).toContain('2001 / 2000');
    clicar(host, 'Devolver proposta');
    expect(host.querySelector('dialog[open]')).toBeNull();
    preencher(host, 'Justificativa válida.');
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    expect(host.querySelectorAll('dialog')[1]?.textContent).toContain(
      'votos da proposta deixam de valer',
    );
  });

  it('preserva a justificativa na recusa e na releitura da proposta', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    preencher(host, 'Justificativa válida.');
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    host.querySelectorAll<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')[1]?.click();
    const pedido = TestBed.inject(HttpTestingController).expectOne(`${BASE}/devolucao`);
    expect(pedido.request.body).toEqual({ justificativa: 'Justificativa válida.' });
    pedido.flush(
      { title: 'Recusa', detail: 'Não foi possível devolver.', status: 409 },
      {
        status: 409,
        statusText: 'Recusa',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar();
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO });
    fixture.detectChanges();
    expect(host.querySelector('textarea')?.value).toBe('Justificativa válida.');
    expect(host.querySelector('[role="status"]')?.textContent).not.toContain(
      'Justificativa válida.',
    );
  });

  it('preserva e identifica a justificativa da proposta anterior', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    preencher(host, 'Justificativa válida.');
    fixture.componentRef.setInput('julgamento', { ...JULGAMENTO, proposta: { id: 'outra' } });
    fixture.detectChanges();
    expect(host.querySelector('textarea')?.value).toBe('Justificativa válida.');
    expect(host.textContent).toContain('O texto abaixo foi escrito para a proposta anterior');
  });

  it('aceita até 2000 caracteres depois de retirar os espaços das pontas', () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    preencher(host, ` ${'a'.repeat(2000)} `);
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    expect(host.textContent).toContain('2000 / 2000');
    expect(host.querySelectorAll('dialog')[1]?.open).toBe(true);
  });

  it('repete a devolução sem confirmação com o mesmo conteúdo e a mesma chave', async () => {
    const fixture = preparar();
    const host = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    preencher(host, 'Justificativa válida.');
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    host.querySelectorAll<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')[1]?.click();
    const primeiro = http.expectOne(`${BASE}/devolucao`);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.flush(
      { title: 'Falha', status: 500 },
      { status: 500, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await atualizar();
    expect(host.querySelector('textarea')?.readOnly).toBe(true);
    expect(host.textContent).toContain('Confirme o resultado da devolução.');
    clicar(host, 'Devolver proposta');
    fixture.detectChanges();
    host.querySelectorAll<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')[1]?.click();
    const segundo = http.expectOne(`${BASE}/devolucao`);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(segundo.request.body).toEqual({ justificativa: 'Justificativa válida.' });
    segundo.flush({ id: 'j' });
    await atualizar();
    expect(host.textContent).toContain('Proposta devolvida.');
  });

  it.each([
    {
      ...JULGAMENTO,
      decididoPorUmaPessoa: true,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: false,
        impedimentosDoEncerramento: null,
      },
    },
    { ...JULGAMENTO, proposta: null },
    {
      ...JULGAMENTO,
      minhaParticipacao: {
        ...JULGAMENTO.minhaParticipacao,
        podeEncerrar: false,
        conduz: false,
        impedimentosDoEncerramento: null,
      },
    },
  ])('não oferece ações sem proposta, votação ou permissão', (julgamento) => {
    const fixture = preparar();
    fixture.componentRef.setInput('julgamento', julgamento);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
