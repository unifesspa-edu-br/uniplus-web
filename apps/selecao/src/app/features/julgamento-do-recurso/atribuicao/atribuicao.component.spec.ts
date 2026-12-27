import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type JulgamentoDeRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { AtribuicaoDoRecursoComponent } from './atribuicao.component';

const URL = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j';

function confirmarAtribuicao(host: HTMLElement): void {
  [...host.querySelectorAll('button')]
    .find((botao) => botao.textContent?.includes('Confirmar atribuição'))
    ?.click();
}

function errosDaRecusa(erroNoCampo: boolean, mudou: boolean, codigoDoDestino: string) {
  if (!erroNoCampo) return [];
  const erros = [
    { field: 'designacaoId', code: codigoDoDestino, message: 'Pessoa indisponível' },
    {
      field: 'designacaoId',
      code: 'uniplus.selecao.recurso.outro_impedimento',
      message: 'Pessoa impedida.',
    },
  ];
  if (mudou)
    erros.push({
      field: 'atribuicaoVistaId',
      code: 'uniplus.selecao.recurso.atribuicao_mudou',
      message: 'A atribuição mudou.',
    });
  return erros;
}

function conferirRecusasDoCampo(host: HTMLElement): void {
  expect(host.querySelector('#recusas-da-pessoa')?.textContent).toContain('Pessoa impedida.');
  expect(host.querySelector('#pessoa-que-recebe')?.getAttribute('aria-describedby')).toContain(
    'recusas-da-pessoa',
  );
}

describe('atribuição do recurso', () => {
  it('mostra a espera de nova atribuição e permite a passagem à presidência', () => {
    TestBed.configureTestingModule({
      imports: [AtribuicaoDoRecursoComponent],
      providers: [provideHttpClient(), { provide: SELECAO_BASE_PATH, useValue: '' }],
    });
    const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('podePresidir', true);
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: {
        situacao: { codigo: 'AGUARDA_NOVA_ATRIBUICAO', rotulo: 'Aguarda nova atribuição' },
        podeAssumir: false,
      },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Aguarda nova atribuição');
    expect(texto).toContain('Passar a outra pessoa');
    expect(texto).not.toContain('Assumir');
  });
  it('limpa a escolha e a justificativa ao mudar de julgamento', async () => {
    TestBed.configureTestingModule({
      imports: [AtribuicaoDoRecursoComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('podePresidir', true);
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: false },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    http.expectOne(`${URL}/pessoas-que-podem-receber`).flush([]);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    const justificativa = host.querySelector<HTMLTextAreaElement>('textarea');
    if (!justificativa) throw new Error('Justificativa ausente');
    justificativa.value = 'Texto não enviado';
    justificativa.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.temTextoNaoEnviado()).toBe(true);
    fixture.componentRef.setInput('julgamentoId', 'outro');
    fixture.detectChanges();
    expect(fixture.componentInstance.temTextoNaoEnviado()).toBe(false);
    expect(host.querySelector('textarea')).toBeNull();
    http.verify();
  });
  it.each([
    [false, false, 'uniplus.selecao.avaliacao.destino_indisponivel'],
    [true, false, 'uniplus.selecao.avaliacao.destino_indisponivel'],
    [true, false, 'uniplus.selecao.recurso.pessoa_candidata'],
    [true, true, 'uniplus.selecao.recurso.pessoa_candidata'],
  ])(
    'mantém a justificativa na recusa do destino: campo %s, atribuição mudou %s, código %s',
    async (erroNoCampo, mudou, codigoDoDestino) => {
      TestBed.configureTestingModule({
        imports: [AtribuicaoDoRecursoComponent],
        providers: [
          provideHttpClient(withInterceptors([apiResultInterceptor])),
          provideHttpClientTesting(),
          { provide: SELECAO_BASE_PATH, useValue: '' },
        ],
      });
      const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
      const http = TestBed.inject(HttpTestingController);
      fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
      fixture.componentRef.setInput('julgamentoId', 'j');
      fixture.componentRef.setInput('podePresidir', true);
      fixture.componentRef.setInput('julgamento', {
        decididoPorUmaPessoa: true,
        atribuicao: {
          id: null,
          situacao: { codigo: 'LIVRE', rotulo: 'Livre' },
          podeAssumir: false,
        },
      } as JulgamentoDeRecursoParaABancaDto);
      const host = fixture.nativeElement as HTMLElement;
      const atualizar = vi.fn();
      fixture.componentInstance.atualizar.subscribe(atualizar);
      fixture.componentInstance.atualizar.subscribe(() =>
        fixture.componentRef.setInput('consultando', true),
      );
      fixture.detectChanges();
      host.querySelector<HTMLButtonElement>('button')?.click();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
      http
        .expectOne(`${URL}/pessoas-que-podem-receber`)
        .flush([{ designacaoId: 'd', nome: null, funcao: { codigo: 'M', rotulo: 'Membro' } }]);
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      const escolha = host.querySelector<HTMLSelectElement>('#pessoa-que-recebe');
      const justificativa = host.querySelector<HTMLTextAreaElement>('textarea');
      if (!escolha || !justificativa) throw new Error('Campos ausentes');
      escolha.value = 'd';
      escolha.dispatchEvent(new Event('change'));
      justificativa.value = 'Justificativa fictícia';
      justificativa.dispatchEvent(new Event('input'));
      confirmarAtribuicao(host);
      http.expectOne(`${URL}/atribuicoes`).flush(
        {
          code: erroNoCampo
            ? 'uniplus.validacao'
            : 'uniplus.selecao.avaliacao.destino_indisponivel',
          title: 'Pessoa indisponível',
          status: 422,
          errors: errosDaRecusa(erroNoCampo, mudou, codigoDoDestino),
        },
        {
          status: 422,
          statusText: 'Erro',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      http
        .expectOne(`${URL}/pessoas-que-podem-receber`)
        .flush([{ designacaoId: 'd', nome: null, funcao: { codigo: 'M', rotulo: 'Membro' } }]);
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
      expect(
        host.querySelector(erroNoCampo ? '#recusas-da-pessoa' : 'ui-select')?.textContent,
      ).toContain('Pessoa indisponível');
      if (erroNoCampo) conferirRecusasDoCampo(host);
      expect(justificativa.value).toBe('Justificativa fictícia');
      if (mudou) {
        expect(atualizar).toHaveBeenCalledOnce();
        fixture.componentRef.setInput('julgamento', {
          decididoPorUmaPessoa: true,
          atribuicao: {
            id: 'nova',
            situacao: { codigo: 'COM_OUTRA_PESSOA', rotulo: 'Com outra pessoa' },
            podeAssumir: false,
          },
        } as JulgamentoDeRecursoParaABancaDto);
        fixture.componentRef.setInput('consultando', false);
        fixture.detectChanges();
        confirmarAtribuicao(host);
        const novoEnvio = http.expectOne(`${URL}/atribuicoes`);
        expect(novoEnvio.request.body.atribuicaoVistaId).toBe('nova');
        expect(novoEnvio.request.body.justificativa).toBe('Justificativa fictícia');
        novoEnvio.flush({ id: 'atribuicao' });
        await new Promise((resolve) => setTimeout(resolve));
      } else expect(atualizar).toHaveBeenCalledOnce();
      http.verify();
    },
  );
  it.each([false, true])(
    'esconde a passagem quando decidido e respeita podeAssumir: %s',
    (podeAssumir) => {
      TestBed.configureTestingModule({
        imports: [AtribuicaoDoRecursoComponent],
        providers: [provideHttpClient(), { provide: SELECAO_BASE_PATH, useValue: '' }],
      });
      const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
      fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
      fixture.componentRef.setInput('julgamentoId', 'j');
      fixture.componentRef.setInput('podePresidir', true);
      fixture.componentRef.setInput('julgamento', {
        situacao: { codigo: 'DECIDIDO' },
        decididoPorUmaPessoa: true,
        atribuicao: { situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir },
      } as JulgamentoDeRecursoParaABancaDto);
      fixture.detectChanges();
      const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(texto).not.toContain('Passar a outra pessoa');
      expect(texto.includes('Assumir')).toBe(podeAssumir);
    },
  );
  it('repete a assunção sem resposta com a mesma chave e não envia duas vezes', async () => {
    TestBed.configureTestingModule({
      imports: [AtribuicaoDoRecursoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: true },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const botao = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');
    expect(botao).toBeTruthy();
    botao?.click();
    botao?.click();
    const envio = http.expectOne(`${URL}/assuncao`);
    const chave = envio.request.headers.get('Idempotency-Key');
    expect(chave).toBeTruthy();
    envio.error(new ProgressEvent('error'));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(botao?.textContent).toContain('Repetir envio');
    botao?.click();
    const repeticao = http.expectOne(`${URL}/assuncao`);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    repeticao.flush({ atribuicaoId: 'a' });
    await new Promise((resolve) => setTimeout(resolve));
    http.verify();
  });
  it('repete a assunção após atualização que informa que o recurso está com a pessoa', async () => {
    TestBed.configureTestingModule({
      imports: [AtribuicaoDoRecursoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: true },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('button')?.click();
    const envio = http.expectOne(`${URL}/assuncao`);
    const chave = envio.request.headers.get('Idempotency-Key');
    const corpo = envio.request.body;
    expect(chave).toBeTruthy();
    envio.error(new ProgressEvent('error'));
    await new Promise((resolve) => setTimeout(resolve));
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: {
        id: 'a',
        situacao: { codigo: 'COM_VOCE', rotulo: 'Com você' },
        podeAssumir: false,
      },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const repetir = [...host.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Repetir envio'),
    );
    expect(repetir).toBeTruthy();
    repetir?.click();
    const repeticao = http.expectOne(`${URL}/assuncao`);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(repeticao.request.body).toEqual(corpo);
    repeticao.flush({ atribuicaoId: 'a' });
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(host.textContent).not.toContain('Repetir envio');
    http.verify();
  });

  it('pede nova escolha quando a pessoa guardada não está na lista relida', async () => {
    TestBed.configureTestingModule({
      imports: [AtribuicaoDoRecursoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const fixture = TestBed.createComponent(AtribuicaoDoRecursoComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    fixture.componentRef.setInput('julgamentoId', 'j');
    fixture.componentRef.setInput('podePresidir', true);
    fixture.componentRef.setInput('julgamento', {
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: false },
    } as JulgamentoDeRecursoParaABancaDto);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    http
      .expectOne(`${URL}/pessoas-que-podem-receber`)
      .flush([{ designacaoId: 'd', nome: null, funcao: { codigo: 'M', rotulo: 'Membro' } }]);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    const escolha = host.querySelector<HTMLSelectElement>('#pessoa-que-recebe');
    const justificativa = host.querySelector<HTMLTextAreaElement>('textarea');
    if (!escolha || !justificativa) throw new Error('Campos ausentes');
    escolha.value = 'd';
    escolha.dispatchEvent(new Event('change'));
    justificativa.value = 'Justificativa fictícia';
    justificativa.dispatchEvent(new Event('input'));
    [...host.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes('Cancelar'))
      ?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('button')?.click();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    http
      .expectOne(`${URL}/pessoas-que-podem-receber`)
      .flush([{ designacaoId: 'e', nome: null, funcao: { codigo: 'M', rotulo: 'Membro' } }]);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    confirmarAtribuicao(host);
    fixture.detectChanges();
    http.expectNone(`${URL}/atribuicoes`);
    expect(host.querySelector('ui-select')?.textContent).toContain(
      'Escolha a pessoa que vai receber.',
    );
    expect(host.querySelector('#pessoa-que-recebe')?.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(
      'Justificativa fictícia',
    );
    http.verify();
  });
});
