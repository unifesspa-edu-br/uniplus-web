import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  AUTORIZACAO_BASE_PATH,
  TermosDeResponsabilidadeApi,
} from '@uniplus/shared-data/autorizacao';
import { ok, versaoDoTermo } from '../testes';
import { PublicacaoDoTermo } from './publicacao-do-termo';
import { PublicacaoDoTermoPage } from './publicacao-do-termo.page';

const api = { publicar: vi.fn() };

function respostaDaApi() {
  const versao = versaoDoTermo();
  return withInterceptors([
    (req) => of(new HttpResponse({ body: ok(req.url.includes('/vigente') ? versao : [versao]) })),
  ]);
}
function configurar() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
      provideHttpClient(respostaDaApi()),
      { provide: TermosDeResponsabilidadeApi, useValue: api },
      { provide: NotificationService, useValue: { success: vi.fn(), errorFromProblem: vi.fn() } },
    ],
  });
}

async function abrir() {
  configurar();
  const fixture = TestBed.createComponent(PublicacaoDoTermoPage);
  const host = fixture.nativeElement as HTMLElement;
  document.body.appendChild(host);
  fixture.detectChanges();
  await assentar();
  return { host, publicacao: fixture.debugElement.injector.get(PublicacaoDoTermo) };
}

async function assentar() {
  const app = TestBed.inject(ApplicationRef);
  await app.whenStable();
  app.tick();
}

function digitar(campo: HTMLInputElement | HTMLTextAreaElement, valor: string) {
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

function campoDeTexto(host: HTMLElement): HTMLTextAreaElement {
  const campo = host.querySelector<HTMLTextAreaElement>('#cfg-termo-texto');
  if (!campo) throw new Error('Campo de texto ausente');
  return campo;
}

function campoDoAto(host: HTMLElement): HTMLInputElement {
  const campo = host.querySelector<HTMLInputElement>('input[formcontrolname="ato"]');
  if (!campo) throw new Error('Campo do ato ausente');
  return campo;
}

function enviar(host: HTMLElement): void {
  const formulario = host.querySelector('form');
  if (!formulario) throw new Error('Formulário ausente');
  formulario.dispatchEvent(new Event('submit'));
}

beforeEach(() => {
  vi.resetAllMocks();
  TestBed.resetTestingModule();
});
afterEach(() => {
  document.body.innerHTML = '';
});

it('associa o rótulo, a dica e o contador ao campo e mostra a barra', async () => {
  const { host } = await abrir();
  const campo = campoDeTexto(host);
  expect(host.querySelector('label[for="cfg-termo-texto"]')?.textContent).toBe(
    'Texto da versão nova',
  );
  expect(host.querySelector('[role="toolbar"][aria-label="Formatação do texto"]')).not.toBeNull();
  expect(campo.getAttribute('aria-describedby')?.split(' ')).toEqual([
    'cfg-termo-texto-dica',
    'cfg-termo-texto-dica-listas',
    'cfg-termo-texto-contador',
  ]);
});

it('mostra obrigatoriedade e contador', async () => {
  const { host } = await abrir();
  const campo = campoDeTexto(host);
  expect(campo.getAttribute('aria-required')).toBe('true');
  expect(host.querySelector('#cfg-termo-texto-dica')?.textContent).toContain('Entre 200 e');
  expect(host.querySelector('#cfg-termo-texto-contador')?.textContent).toContain(
    `0 de ${campo.maxLength.toLocaleString('pt-BR')} caracteres`,
  );
});

async function conferirVisualizacao(host: HTMLElement): Promise<void> {
  host.querySelector<HTMLButtonElement>('#cfg-termo-texto-aba-visualizar')?.click();
  await assentar();
  expect(host.querySelector('#cfg-termo-texto-painel-visualizar strong')?.textContent).toBe(
    'destaque',
  );
  expect(host.querySelector('#cfg-termo-texto-painel-visualizar h3')?.textContent).toBe('Título');
}

it('atualiza o formulário, a prévia e envia o texto digitado', async () => {
  const { host, publicacao } = await abrir();
  const texto = '# Título\n\n' + 'Um parágrafo com **destaque**. '.repeat(10);
  api.publicar.mockReturnValue(of(ok(versaoDoTermo())));
  digitar(campoDeTexto(host), texto);
  digitar(campoDoAto(host), 'Portaria 1/2026');
  await assentar();
  expect(publicacao.form.controls.texto.value).toBe(texto);
  await conferirVisualizacao(host);
  enviar(host);
  await assentar();
  expect(api.publicar.mock.calls[0]?.[0]).toMatchObject({ texto });
});

it.each([{ ctrlKey: true }, { metaKey: true }])(
  'não publica pelo atalho Enter',
  async (modificador) => {
    const { host } = await abrir();
    digitar(campoDeTexto(host), 'Texto institucional. '.repeat(20));
    digitar(campoDoAto(host), 'Portaria 1/2026');
    await assentar();
    campoDeTexto(host).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, ...modificador }),
    );
    await assentar();
    expect(api.publicar).not.toHaveBeenCalled();
  },
);

it.each([
  ['', 'Campo obrigatório.'],
  ['Curto', 'Informe ao menos 200 caracteres.'],
])('associa o erro ao campo: %s', async (valor, mensagem) => {
  const { host } = await abrir();
  const campo = campoDeTexto(host);
  digitar(campo, valor);
  enviar(host);
  await assentar();
  expect(campo.getAttribute('aria-invalid')).toBe('true');
  expect(campo.getAttribute('aria-describedby')).toContain('cfg-termo-texto-erro');
  expect(host.querySelector('#cfg-termo-texto-erro[role="alert"]')?.textContent).toContain(
    mensagem,
  );
});
