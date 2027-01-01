import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MENSAGEM_PEDIDO_NAO_ENVIADO, MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { FalhaDaApiComponent } from './falha-da-api.component';

const problema = {
  type: 'https://exemplo.org/erros/uniplus.selecao.problema',
  code: 'uniplus.selecao.problema',
  title: 'Não foi possível continuar',
  detail: 'Confira os dados.',
  status: 400,
  traceId: '',
};

@Component({
  standalone: true,
  imports: [FalhaDaApiComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<sel-falha-da-api [problema]="problema"
    ><a href="/processo">Ver o processo</a></sel-falha-da-api
  >`,
})
class TelaDeTesteComponent {
  problema: typeof problema & { errors?: { field: string; code: string; message: string }[] } =
    problema;
}

describe('FalhaDaApiComponent', () => {
  it('mostra título, detalhe, código e link quando não há causas', () => {
    const fixture = TestBed.createComponent(FalhaDaApiComponent);
    fixture.componentRef.setInput('problema', problema);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain(problema.title);
    expect(tela.textContent).toContain(problema.detail);
    expect(tela.textContent).toContain(problema.code);
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(problema.type);
    expect(tela.querySelector('a')?.getAttribute('target')).toBe('_blank');
    expect(tela.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(tela.querySelector('a .sr-only')?.textContent).toBe(', abre em nova aba');
    expect(tela.querySelector('ul')).toBeNull();
    expect(tela.querySelector('[role="alert"]')).toBeNull();
  });

  it('permite quebrar textos longos sem espaços', () => {
    const fixture = TestBed.createComponent(FalhaDaApiComponent);
    const longo = 'uniplus.' + 'x'.repeat(100);
    fixture.componentRef.setInput('problema', { ...problema, code: longo });
    fixture.detectChanges();
    const paragrafos = (fixture.nativeElement as HTMLElement).querySelectorAll(':scope > p');
    expect(paragrafos[2]?.textContent).toBe(`Código: ${longo}`);
    expect(Array.from(paragrafos, (p) => p.classList.contains('quebra-palavra-longa'))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('mostra o conteúdo projetado ao final', () => {
    const fixture = TestBed.createComponent(TelaDeTesteComponent);
    fixture.detectChanges();
    const componente = fixture.nativeElement.querySelector('sel-falha-da-api') as HTMLElement;
    expect(componente.lastElementChild?.textContent).toBe('Ver o processo');
    expect(componente.lastElementChild?.getAttribute('href')).toBe('/processo');
  });
  it('mostra a mensagem própria e o conteúdo projetado no pedido não enviado', () => {
    const fixture = TestBed.createComponent(TelaDeTesteComponent);
    fixture.componentInstance.problema = {
      ...problema,
      status: 424,
      code: 'uniplus.client.pedido_nao_enviado',
    };
    fixture.detectChanges();
    const tela = fixture.nativeElement.querySelector('sel-falha-da-api') as HTMLElement;
    expect(tela.textContent).toContain(MENSAGEM_PEDIDO_NAO_ENVIADO);
    expect(tela.querySelector('a')?.getAttribute('href')).toBe('/processo');
  });
  it.each([422, 500, 503])('mostra a recusa do Uni+ com status %i', (status) => {
    const fixture = TestBed.createComponent(TelaDeTesteComponent);
    fixture.componentInstance.problema = { ...problema, status };
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain(problema.title);
    expect(tela.textContent).toContain(problema.code);
    expect(tela.querySelector('a')?.getAttribute('href')).toBe(problema.type);
  });

  it.each([
    ['sem resposta', { status: 0, code: 'uniplus.client.network_error' }],
    ['resposta inesperada 503', { status: 503, code: 'uniplus.client.unexpected_response' }],
    ['resposta inesperada 404', { status: 404, code: 'uniplus.client.unexpected_response' }],
    ['sem prefixo', { code: 'outro.erro' }],
    ['código vazio', { code: '' }],
    ['título vazio', { title: '  ' }],
  ])('mostra só a mensagem padrão: %s', (_descricao, alteracao) => {
    const fixture = TestBed.createComponent(TelaDeTesteComponent);
    fixture.componentInstance.problema = {
      ...problema,
      ...alteracao,
      errors: [{ field: 'campo', code: 'causa', message: 'Causa recebida' }],
    };
    fixture.detectChanges();
    const tela = fixture.nativeElement.querySelector('sel-falha-da-api') as HTMLElement;
    expect(tela.textContent?.trim()).toBe(MENSAGEM_SEM_RESPOSTA);
    expect(tela.querySelectorAll('p')).toHaveLength(1);
    expect(tela.querySelector('a, sel-causas-no-documento, ul')).toBeNull();
  });
});
