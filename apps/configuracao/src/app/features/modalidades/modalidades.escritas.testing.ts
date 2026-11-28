import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH, ModalidadeDto } from '@uniplus/shared-data/configuracao';
import { ModalidadeFormPage } from './modalidade-form.page';
import { ModalidadesListPage } from './modalidades-list.page';
import { ModalidadesStore } from './modalidades.store';
import { MODALIDADE } from './modalidades-tabela.testing';
import { BASE, URL, URL_ADMIN } from './modalidades-de-teste.testing';

export const modalidade: ModalidadeDto = MODALIDADE;

export function configurar(): void {
  TestBed.configureTestingModule({
    imports: [ModalidadesListPage, ModalidadeFormPage],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([{ path: 'modalidades', children: [] }]),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
    ],
  });
}

export interface Cena {
  readonly fixture: ComponentFixture<ModalidadesListPage>;
  readonly controller: HttpTestingController;
  readonly propagar: () => Promise<void>;
}

export const BOTAO_REMOVER = 'button[aria-label="Remover modalidade V — Modalidade de teste V"]';

const FALHA_503 = { type: 'about:blank', title: 'Indisponível', status: 503, code: 'erro' };

export const raizDe = (cena: Cena): HTMLElement => cena.fixture.nativeElement as HTMLElement;

/** A lista lê 50 por vez; o catálogo inteiro, 100. */
export function pedidoDe(controller: HttpTestingController, limite: '50' | '100') {
  return controller.expectOne((r) => r.url === URL && r.params.get('limit') === limite);
}

export function botaoComTexto(raiz: HTMLElement, texto: string): HTMLButtonElement | undefined {
  return [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === texto,
  );
}

/** Recarrega a lista e responde 503 à lista paginada, deixando a tela em erro. */
export async function recarregarComFalha(cena: Cena): Promise<void> {
  cena.fixture.debugElement.injector.get(ModalidadesStore).recarregar();
  await cena.propagar();
  pedidoDe(cena.controller, '100').flush([modalidade]);
  pedidoDe(cena.controller, '50').flush(FALHA_503, {
    status: 503,
    statusText: 'Service Unavailable',
  });
  await cena.propagar();
}

export async function abrirDialogoDeRemocao(cena: Cena): Promise<void> {
  raizDe(cena).querySelector<HTMLButtonElement>(BOTAO_REMOVER)?.click();
  await cena.propagar();
}

/** Confirma a remoção e devolve o pedido ao servidor, ainda sem resposta. */
export async function confirmarRemocao(cena: Cena): Promise<TestRequest> {
  await abrirDialogoDeRemocao(cena);
  botaoComTexto(raizDe(cena).querySelector('dialog') as HTMLElement, 'Remover')?.click();
  const requisicao = cena.controller.expectOne(`${URL_ADMIN}/${modalidade.id}`);
  await cena.propagar();
  return requisicao;
}

/** Termina a remoção: o servidor aceita e a lista recarrega vazia. */
export async function concluirRemocao(cena: Cena, requisicao: TestRequest): Promise<void> {
  requisicao.flush(null, { status: 204, statusText: 'No Content' });
  await cena.propagar();
  pedidoDe(cena.controller, '100').flush([]);
  pedidoDe(cena.controller, '50').flush([]);
  await cena.propagar();
}
