import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  type ListaDeConferenciaView,
} from '@uniplus/shared-data/configuracao';
import { vi } from 'vitest';
import { BASE_DA_API, problema } from '../../shared/cadastro-em-teste/pagina-de-cadastro.testing';
import {
  InteracaoComATela,
  digitar,
} from '../../shared/interacao-com-a-tela/interacao-com-a-tela.testing';

export const URL = `${BASE_DA_API}/api/configuracao/admin/listas-de-conferencia`;
export const URL_DO_CATALOGO = `${BASE_DA_API}/api/configuracao/dados-candidato`;

export const PAGINAS_DE_ERRO = 'https://erros.example/codigos/';

export const CONDICOES = [[{ dado: 'DADO_DE_TESTE', operador: 'IGUAL', valor: true }]] as const;

export const lista: ListaDeConferenciaView = {
  id: 'lista-1',
  codigo: 'LISTA_DE_TESTE',
  nome: 'Lista de teste',
  descricao: null,
  ativo: true,
  itens: [
    { chave: 'item_primeiro', texto: 'Primeiro ponto' },
    { chave: 'item_segundo', texto: 'Segundo ponto', condicoes: CONDICOES as never },
  ],
};

/** O problema como a API o devolve, com o `type` de onde saem os links das páginas de erro. */
export function comPaginaDeErro([corpo, opcoes]: ReturnType<typeof problema>) {
  const lido = JSON.parse(corpo) as { code: string };
  return [JSON.stringify({ ...lido, type: `${PAGINAS_DE_ERRO}${lido.code}` }), opcoes] as const;
}

interface Montagem {
  /** O `:id` da rota; ausente na criação. */
  readonly id?: string;
  /** `false` monta a tela de quem só consulta. */
  readonly manter?: boolean;
}

function rotaCom(id: string | undefined) {
  return { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } };
}

function permissoesDe(manter: boolean) {
  const tem = (codigo: string) =>
    manter || codigo !== PERMISSAO.configuracao.listasDeConferenciaManter;
  return { tem };
}

function configurar<T>(pagina: Type<T>, { id, manter = true }: Montagem): void {
  TestBed.configureTestingModule({
    imports: [pagina],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: ActivatedRoute, useValue: rotaCom(id) },
      { provide: PermissoesService, useValue: permissoesDe(manter) },
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE_DA_API },
    ],
  });
}

/** Uma tela das listas montada no TestBed, com o servidor simulado, e os gestos dos testes. */
export class TelaDasListas<T> {
  fixture!: ComponentFixture<T>;
  controller!: HttpTestingController;
  interacao!: InteracaoComATela;

  async montar(pagina: Type<T>, montagem: Montagem = {}): Promise<void> {
    configurar(pagina, montagem);
    this.controller = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    this.fixture = TestBed.createComponent(pagina);
    this.interacao = new InteracaoComATela(this.fixture);
    document.body.appendChild(this.raiz);
    await this.interacao.propagar();
  }

  desmontar(): void {
    this.controller.verify();
    this.raiz.remove();
    vi.restoreAllMocks();
  }

  get raiz(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  get texto(): string {
    return (this.raiz.textContent ?? '').replace(/\s+/g, ' ');
  }

  async clicar(seletor: string): Promise<void> {
    await this.interacao.acionar(this.interacao.elemento(seletor));
  }

  async digitar(seletor: string, valor: string): Promise<void> {
    digitar(this.interacao.elemento<HTMLInputElement>(seletor), valor);
    await this.interacao.propagar();
  }

  async enviar(): Promise<void> {
    this.interacao.elemento('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await this.interacao.propagar();
  }
}
