import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, useApiResource } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { EstadoDaLeituraComponent } from './estado-da-leitura';
import { acompanharLeituraDaTela } from './leitura-da-tela';

const ROTA = '/api/item';

@Component({
  selector: 'ui-tela-de-teste',
  standalone: true,
  imports: [EstadoDaLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ui-estado-da-leitura
    [leitura]="leitura"
    naoEncontrada="Não há este item"
    detalheNaoEncontrada="Ele aparece depois de publicado."
  />`,
})
class TelaDeTesteComponent {
  private readonly recurso = useApiResource<{ quebrado?: boolean }>(() => ({ url: ROTA }));
  readonly registro = signal<string | null>('primeiro');
  readonly leitura = acompanharLeituraDaTela(this.recurso, () => null, {
    ehAusencia: (problema) => problema.code === 'uniplus.item.nao_publicado',
    ilegivel: computed(() => this.recurso.data()?.quebrado === true),
    registro: this.registro,
  });
}

async function montar() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const fixture = TestBed.createComponent(TelaDeTesteComponent);
  const propagar = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  };
  const responder = async (corpo: object, status: number) => {
    const headers: Record<string, string> =
      status >= 400 ? { 'Content-Type': 'application/problem+json' } : {};
    TestBed.inject(HttpTestingController)
      .expectOne(ROTA)
      .flush(corpo, { status, statusText: 'resposta', headers });
    await propagar();
  };
  await propagar();
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  return {
    situacao: fixture.componentInstance.leitura.situacao,
    falha: fixture.componentInstance.leitura.falha,
    registro: fixture.componentInstance.registro,
    propagar,
    responder,
    texto,
  };
}

describe('acompanharLeituraDaTela', () => {
  it('diz que está carregando até a resposta chegar', async () => {
    const tela = await montar();

    expect(tela.texto()).toContain('Carregando…');

    await tela.responder({}, 200);
    expect(tela.situacao()).toBe('lida');
    expect(tela.texto().trim()).toBe('');
  });

  it.each([
    [404, 'Não há este item'],
    [403, 'Você não tem acesso a esta consulta'],
    [503, 'Não foi possível carregar'],
  ])('diz o que aconteceu no %i', async (status, esperado) => {
    const tela = await montar();

    await tela.responder({ title: 'Recusado', status }, status);

    expect(tela.texto()).toContain(esperado);
  });

  it('trata como não encontrado a recusa que a tela diz ser ausência, sem oferecer nova tentativa', async () => {
    const tela = await montar();

    await tela.responder(
      { title: 'Recusado', status: 422, code: 'uniplus.item.nao_publicado' },
      422,
    );

    expect(tela.situacao()).toBe('nao-encontrada');
    expect(tela.texto()).toContain('Ele aparece depois de publicado.');
    expect(tela.texto()).not.toContain('Não foi possível carregar');
  });

  it('trata como falha, com nova tentativa, a resposta que a tela não consegue ler', async () => {
    const tela = await montar();

    await tela.responder({ quebrado: true }, 200);

    expect(tela.situacao()).toBe('falha');
    expect(tela.texto()).toContain('dados que esta tela não consegue ler');
    expect(tela.texto()).toContain('Tentar novamente');
  });

  it('mostra no acesso negado o título da recusa, e não o detalhe', async () => {
    const tela = await montar();

    await tela.responder(
      {
        type: 'about:blank',
        title: 'Acesso negado à consulta',
        detail: 'Detalhe que a tela não mostra.',
        status: 403,
        code: 'uniplus.selecao.acesso.negado',
        traceId: 't',
      },
      403,
    );

    expect(tela.texto()).toContain('Acesso negado à consulta');
    expect(tela.texto()).not.toContain('Detalhe que a tela não mostra.');
  });

  it('ao trocar o registro durante a tentativa, a falha do novo registro é a primeira dele', async () => {
    const tela = await montar();

    await tela.responder({ title: 'Recusado', status: 503 }, 503);
    expect(tela.texto()).toContain('Tentar novamente');

    tela.falha.tentar();
    expect(tela.falha.fase()).toBe('tentando');
    tela.registro.set('segundo');

    // A fase vale só para o registro em que a tentativa foi pedida: ao trocar, volta ao início.
    expect(tela.falha.fase()).toBe('inicial');
    await tela.propagar();

    await tela.responder({ title: 'Recusado', status: 503 }, 503);
    expect(tela.falha.fase()).toBe('inicial');
    expect(tela.texto()).toContain('Não foi possível carregar');
    expect(tela.texto()).not.toContain('também falhou');
  });
});
