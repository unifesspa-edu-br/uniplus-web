import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { EstadoDaLeituraComponent } from './estado-da-leitura';
import { LeituraPorCursor } from './leitura-por-cursor';

const ROTA = '/api/itens';
const PROXIMA = `<http://api${ROTA}?cursor=p2&direction=next>; rel="next"`;

const chave = signal<string | null>('a');

@Component({
  selector: 'ui-tela-de-teste',
  standalone: true,
  imports: [EstadoDaLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-estado-da-leitura [leitura]="lista.leitura" naoEncontrada="Não há esta lista" />
    @for (item of lista.itens(); track item) {
      <p>{{ item }}</p>
    }
  `,
})
class TelaDeTesteComponent {
  readonly lista = new LeituraPorCursor<string>({
    chave,
    pedido: (pagina) => ({ url: ROTA, params: { ...pagina } }),
    destino: () => null,
  });
}

async function montar() {
  chave.set('a');
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const fixture = TestBed.createComponent(TelaDeTesteComponent);
  const api = TestBed.inject(HttpTestingController);
  const propagar = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  };
  const responder = async (corpo: object, status = 200, link?: string) => {
    const pedido = api.expectOne((requisicao) => requisicao.url === ROTA);
    const headers: Record<string, string> = link ? { Link: link } : {};
    pedido.flush(corpo, { status, statusText: 'resposta', headers });
    await propagar();
    return pedido.request;
  };
  await propagar();
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  return { api, lista: fixture.componentInstance.lista, propagar, responder, texto };
}

describe('LeituraPorCursor', () => {
  it('pede a primeira página pelo limite e a seguinte pelo cursor, mantendo a atual', async () => {
    const tela = await montar();
    const primeira = await tela.responder(['um'], 200, PROXIMA);
    expect(primeira.params.get('limit')).toBe('50');
    expect(tela.lista.temProxima()).toBe(true);

    tela.lista.avancar();
    await tela.propagar();
    expect(tela.texto()).toContain('um');

    const segunda = await tela.responder(['dois']);
    expect(segunda.params.get('cursor')).toBe('p2');
    expect(tela.texto()).toContain('dois');
  });

  it('volta à primeira página quando o cursor deixa de valer', async () => {
    const tela = await montar();
    await tela.responder(['um'], 200, PROXIMA);
    tela.lista.avancar();
    await tela.propagar();

    await tela.responder({ title: 'Expirado', status: 410, code: 'uniplus.cursor.expirado' }, 410);
    await tela.responder(['um']);

    expect(tela.lista.recomecou()).toBe(true);
  });

  it('lê de novo a primeira página quando pedem, sem tirar a atual da tela', async () => {
    const tela = await montar();
    await tela.responder(['um']);

    tela.lista.recarregar();
    await tela.propagar();
    expect(tela.texto()).toContain('um');
    const pedido = await tela.responder(['zero', 'um']);

    expect(pedido.params.get('limit')).toBe('50');
    expect(tela.texto()).toContain('zero');
  });

  it('não mostra a página de uma lista na outra, nem lê sem chave', async () => {
    const tela = await montar();
    await tela.responder(['um']);

    chave.set(null);
    await tela.propagar();

    expect(tela.lista.itens()).toEqual([]);
    tela.api.expectNone(() => true);
  });

  it.each([
    [404, 'Não há esta lista'],
    [403, 'Você não tem acesso a esta consulta'],
    [503, 'Não foi possível carregar'],
  ])('diz o que aconteceu no %i', async (status, esperado) => {
    const tela = await montar();

    await tela.responder({ title: 'Recusado', status }, status);

    expect(tela.texto()).toContain(esperado);
  });
});
