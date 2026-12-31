import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalidadePage } from './modalidade.page';
import { abrirModalidade } from './modalidade.page.testing';
import { AC, BASE, URL_ADMIN } from './modalidades-de-teste.testing';

describe('Envio na página da modalidade', () => {
  const avisarSucesso = vi.fn();
  const avisar = vi.fn();
  beforeEach(() => {
    avisarSucesso.mockReset();
    avisar.mockReset();
    TestBed.configureTestingModule({
      imports: [ModalidadePage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'modalidades', children: [] }]),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: PermissoesService, useValue: { tem: () => true } },
        {
          provide: NotificationService,
          useValue: { success: avisarSucesso, warning: avisar, errorFromProblem: vi.fn() },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: AC.id }) } },
        },
      ],
    });
  });

  function enviar(raiz: HTMLElement) {
    raiz.querySelector('form')?.dispatchEvent(new Event('submit'));
    return TestBed.inject(HttpTestingController).expectOne(`${URL_ADMIN}/${AC.id}`);
  }

  function conferirRecusas(raiz: HTMLElement, nome: HTMLInputElement) {
    const descricao = raiz.querySelector('#cfg-mod-descricao') as HTMLInputElement;
    expect(raiz.querySelector('#cfg-mod-nome-obrigatorio')?.textContent).toContain(
      'Informe o nome',
    );
    expect(nome.getAttribute('aria-describedby')).toContain('cfg-mod-nome-obrigatorio');
    expect(raiz.querySelector('#cfg-mod-descricao-erro')?.textContent).toContain(
      'Descrição acima do limite.',
    );
    expect(descricao.getAttribute('aria-describedby')).toContain('cfg-mod-descricao-erro');
    expect(document.activeElement).toBe(nome);
  }

  function recusarDescricao(pedido: ReturnType<typeof enviar>) {
    pedido.flush(JSON.stringify(recusaDaDescricao()), {
      status: 422,
      statusText: 'Recusa',
      headers: { 'content-type': 'application/problem+json' },
    });
  }

  function recusaDaDescricao() {
    return {
      type: 'about:blank',
      status: 422,
      title: 'Dados inválidos',
      code: 'uniplus.validacao',
      errors: [
        { field: 'Descricao', code: 'descricao_tamanho', message: 'Descrição acima do limite.' },
      ],
    };
  }

  it('apresenta recusas locais e do servidor ligadas aos campos e foca o primeiro inválido', async () => {
    const fixture = await abrirModalidade();
    const raiz = fixture.nativeElement as HTMLElement;
    const pedido = enviar(raiz);
    const nome = raiz.querySelector('#cfg-mod-nome') as HTMLInputElement;
    nome.value = '';
    nome.dispatchEvent(new Event('input'));
    nome.dispatchEvent(new Event('blur'));
    recusarDescricao(pedido);
    TestBed.tick();
    fixture.detectChanges();
    conferirRecusas(raiz, nome);
  });

  it('notifica a atualização e volta à lista após salvar', async () => {
    const fixture = await abrirModalidade();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviar(fixture.nativeElement).flush(null, { status: 204, statusText: 'No Content' });
    expect(avisarSucesso).toHaveBeenCalledWith('Modalidade atualizada', AC.nome);
    expect(navegar).toHaveBeenCalledWith(['/modalidades']);
  });

  it('avisa que a modalidade não foi encontrada e volta à lista quando o envio retorna 404', async () => {
    const fixture = await abrirModalidade();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviar(fixture.nativeElement).flush(
      { title: 'Não encontrada', status: 404 },
      { status: 404, statusText: 'Não encontrada' },
    );
    expect(avisar).toHaveBeenCalledWith(
      'Modalidade não encontrada',
      'A lista será mostrada novamente.',
    );
    expect(JSON.stringify(avisar.mock.calls)).not.toMatch(/removeu|removida|outra pessoa/i);
    expect(navegar).toHaveBeenCalledWith(['/modalidades']);
  });

  it('mostra alerta de falha de rede e reenvia com a mesma chave de idempotência', async () => {
    const fixture = await abrirModalidade();
    const raiz = fixture.nativeElement as HTMLElement;
    const primeira = enviar(raiz);
    primeira.error(new ProgressEvent('error'));
    TestBed.tick();
    fixture.detectChanges();
    expect(raiz.textContent).toContain('Sem resposta do servidor');
    expect(raiz.textContent).not.toContain('Não foi possível salvar');
    const segunda = enviar(raiz);
    expect(primeira.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    segunda.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('envia somente identificação, nome, descrição e base legal no PUT', async () => {
    const fixture = await abrirModalidade();
    const pedido = enviar(fixture.nativeElement);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({
      id: AC.id,
      nome: AC.nome,
      descricao: AC.descricao,
      baseLegal: AC.baseLegal,
    });
    pedido.flush(null, { status: 204, statusText: 'No Content' });
  });
});
