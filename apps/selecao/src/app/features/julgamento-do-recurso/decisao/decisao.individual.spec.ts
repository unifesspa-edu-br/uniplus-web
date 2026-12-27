import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { DecisaoComponent } from './decisao.component';
import { PropostaComponent } from '../proposta/proposta.component';

const julgamento = {
  decididoPorUmaPessoa: true,
  atribuicao: { situacao: { codigo: 'COM_VOCE' } },
  situacao: { codigo: 'PRONTO_PARA_JULGAR' },
  proposta: { id: 'proposta' },
  minhaParticipacao: { conduz: true },
  votacao: null,
  motivosAceitos: [
    { id: 'f', nome: 'Favorável', sentido: { codigo: 'FAVORAVEL', rotulo: 'Favorável' } },
    { id: 'd', nome: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL', rotulo: 'Desfavorável' } },
  ],
};

describe('Decisão por uma pessoa', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [DecisaoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );

  it('mostra todos os motivos e os itens somente para sentido desfavorável', () => {
    const tela = TestBed.createComponent(DecisaoComponent);
    tela.componentRef.setInput('julgamento', julgamento);
    tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    tela.componentRef.setInput('julgamentoId', 'j');
    tela.detectChanges();
    const host = tela.nativeElement as HTMLElement;
    const motivo = host.querySelector('select') as HTMLSelectElement;
    expect(motivo.options).toHaveLength(3);
    motivo.value = 'f';
    motivo.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(host.textContent).toContain('Sentido: Favorável');
    expect(host.querySelector('#item-decisao')).toBeNull();
    motivo.value = 'd';
    motivo.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(host.textContent).toContain('Sentido: Desfavorável');
    expect(host.querySelector('#item-decisao')).not.toBeNull();
  });

  it('confirma uma decisão uma vez e repete o corpo e a chave após falha de rede', async () => {
    const tela = TestBed.createComponent(DecisaoComponent);
    tela.componentRef.setInput('julgamento', { ...julgamento, proposta: { id: 'nova' } });
    tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    tela.componentRef.setInput('julgamentoId', 'j');
    tela.detectChanges();
    const host = tela.nativeElement as HTMLElement;
    const motivo = host.querySelector('select') as HTMLSelectElement;
    motivo.value = 'f';
    motivo.dispatchEvent(new Event('change'));
    const justificativa = host.querySelector('textarea') as HTMLTextAreaElement;
    justificativa.value = 'Justificativa fictícia';
    justificativa.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    const confirmar = host.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-dialog-confirm"]',
    );
    confirmar?.click();
    confirmar?.click();
    const http = TestBed.inject(HttpTestingController);
    const url =
      '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/decisao';
    const primeiro = http.expectOne(url);
    expect(primeiro.request.body.propostaId).toBe('nova');
    const chave = primeiro.request.headers.get('Idempotency-Key');
    expect(chave).toBeTruthy();
    primeiro.error(new ProgressEvent('error'));
    await new Promise((resolve) => setTimeout(resolve));
    tela.detectChanges();
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    const segundo = http.expectOne(url);
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    segundo.flush({ id: 'decisao' });
    await new Promise((resolve) => setTimeout(resolve));
    http.verify();
  });

  it.each(['acrescentado', 'digitado'])(
    'avisa sobre item %s e conserva o conteúdo ao mudar o sentido',
    (tipo) => {
      const tela = TestBed.createComponent(DecisaoComponent);
      tela.componentRef.setInput('julgamento', julgamento);
      tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
      tela.componentRef.setInput('julgamentoId', 'j');
      tela.detectChanges();
      const host = tela.nativeElement as HTMLElement;
      const motivo = host.querySelector('select') as HTMLSelectElement;
      motivo.value = 'd';
      motivo.dispatchEvent(new Event('change'));
      tela.detectChanges();
      const item = host.querySelector('#item-decisao') as HTMLInputElement;
      item.value = 'Item 1';
      item.dispatchEvent(new Event('input'));
      if (tipo === 'acrescentado')
        [...host.querySelectorAll('button')]
          .find((botao) => botao.textContent?.includes('Acrescentar item'))
          ?.click();
      motivo.value = 'f';
      motivo.dispatchEvent(new Event('change'));
      tela.detectChanges();
      expect(host.querySelector('#item-decisao')).not.toBeNull();
      if (tipo === 'acrescentado') expect(host.textContent).toContain('Item 1');
      else expect(host.querySelector<HTMLInputElement>('#item-decisao')?.value).toBe('Item 1');
      expect(
        [...host.querySelectorAll('[role="status"]')].some((aviso) =>
          aviso.textContent?.includes(
            'Os itens do edital informados não serão enviados: só acompanham decisão desfavorável.',
          ),
        ),
      ).toBe(true);
      motivo.value = 'd';
      motivo.dispatchEvent(new Event('change'));
      tela.detectChanges();
      expect(host.textContent).not.toContain('Os itens do edital informados não serão enviados');
      if (tipo === 'acrescentado') expect(host.textContent).toContain('Item 1');
      else expect(host.querySelector<HTMLInputElement>('#item-decisao')?.value).toBe('Item 1');
    },
  );

  it('conserva a justificativa para copiar quando a atribuição muda', () => {
    const tela = TestBed.createComponent(DecisaoComponent);
    tela.componentRef.setInput('julgamento', julgamento);
    tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    tela.componentRef.setInput('julgamentoId', 'j');
    tela.detectChanges();
    const host = tela.nativeElement as HTMLElement;
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = 'Texto para copiar';
    texto.dispatchEvent(new Event('input'));
    tela.componentRef.setInput('julgamento', {
      ...julgamento,
      atribuicao: { situacao: { codigo: 'COM_OUTRA_PESSOA' } },
    });
    tela.detectChanges();
    expect(host.textContent).toContain('Texto para copiar');
    expect(host.querySelector('textarea')).toBeNull();
    tela.componentRef.setInput('julgamento', julgamento);
    tela.detectChanges();
    expect((host.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Texto para copiar');
    expect(host.querySelector('sel-escritos-por-copiar')).toBeNull();
  });

  it('limpa os dados dos dois componentes ao trocar de julgamento e conserva o texto na troca de proposta', () => {
    const decisao = TestBed.createComponent(DecisaoComponent);
    const proposta = TestBed.createComponent(PropostaComponent);
    for (const tela of [decisao, proposta]) {
      tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
      tela.componentRef.setInput('julgamentoId', 'j');
      tela.componentRef.setInput('julgamento', julgamento);
    }
    proposta.componentRef.setInput('julgamento', {
      ...julgamento,
      edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
    });
    decisao.detectChanges();
    proposta.detectChanges();
    const host = decisao.nativeElement as HTMLElement;
    const motivo = host.querySelector('select') as HTMLSelectElement;
    motivo.value = 'd';
    motivo.dispatchEvent(new Event('change'));
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = 'Justificativa do primeiro recurso';
    texto.dispatchEvent(new Event('input'));
    decisao.detectChanges();
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    item.value = 'Item 1';
    item.dispatchEvent(new Event('input'));
    [...host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Acrescentar item'))
      ?.click();
    const hostProposta = proposta.nativeElement as HTMLElement;
    [...hostProposta.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Acrescentar nota'))
      ?.click();
    proposta.detectChanges();
    decisao.componentRef.setInput('julgamento', { ...julgamento, proposta: { id: 'outra' } });
    decisao.detectChanges();
    expect(texto.value).toBe('Justificativa do primeiro recurso');
    expect(host.textContent).toContain('Item 1');
    decisao.componentRef.setInput('julgamentoId', 'outro');
    proposta.componentRef.setInput('julgamentoId', 'outro');
    decisao.detectChanges();
    proposta.detectChanges();
    expect(motivo.value).toBe('');
    expect(texto.value).toBe('');
    expect(host.textContent).not.toContain('Item 1');
    expect(hostProposta.querySelector('#nota-0')).toBeNull();
  });

  it.each(['nao_esta_com_voce', 'atribuicao_mudou'])(
    'mostra a recusa %s e conserva a justificativa',
    async (codigo) => {
      const tela = TestBed.createComponent(DecisaoComponent);
      tela.componentRef.setInput('julgamento', julgamento);
      tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
      tela.componentRef.setInput('julgamentoId', 'j');
      tela.detectChanges();
      const host = tela.nativeElement as HTMLElement;
      const motivo = host.querySelector('select') as HTMLSelectElement;
      motivo.value = 'd';
      motivo.dispatchEvent(new Event('change'));
      const texto = host.querySelector('textarea') as HTMLTextAreaElement;
      texto.value = 'Justificativa preenchida';
      texto.dispatchEvent(new Event('input'));
      tela.detectChanges();
      host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
      tela.detectChanges();
      host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
      TestBed.inject(HttpTestingController)
        .expectOne(
          '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/decisao',
        )
        .flush(
          {
            status: 403,
            code: `uniplus.selecao.recurso.${codigo}`,
            title: 'Atribuição alterada.',
            detail: 'Atribuição alterada.',
          },
          {
            status: 403,
            statusText: 'Recusa',
            headers: { 'Content-Type': 'application/problem+json' },
          },
        );
      await new Promise((resolve) => setTimeout(resolve));
      tela.detectChanges();
      expect(host.textContent).toContain('Atribuição alterada.');
      expect(host.textContent).toContain('Justificativa preenchida');
      expect(host.querySelector('textarea')).toBeNull();
    },
  );
});
