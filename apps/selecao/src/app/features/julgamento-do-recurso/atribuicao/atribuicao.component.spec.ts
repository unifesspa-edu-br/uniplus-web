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

describe('atribuição do recurso', () => {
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
  it.each([false, true])(
    'mantém a justificativa quando o destino fica indisponível: %s',
    async (erroNoCampo) => {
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
      [...host.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Confirmar atribuição'))
        ?.click();
      http.expectOne(`${URL}/atribuicoes`).flush(
        {
          code: erroNoCampo
            ? 'uniplus.validacao'
            : 'uniplus.selecao.avaliacao.destino_indisponivel',
          title: 'Pessoa indisponível',
          status: 422,
          errors: erroNoCampo
            ? [
                {
                  field: 'designacaoId',
                  code: 'uniplus.selecao.avaliacao.destino_indisponivel',
                  message: 'Pessoa indisponível',
                },
              ]
            : [],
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
      expect(host.textContent).toContain('Pessoa indisponível');
      expect(justificativa.value).toBe('Justificativa fictícia');
      expect(atualizar).not.toHaveBeenCalled();
      http.verify();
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
});
