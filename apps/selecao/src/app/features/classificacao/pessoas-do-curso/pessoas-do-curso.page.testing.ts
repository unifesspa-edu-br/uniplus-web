import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AceitesPendentes, AuthService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import { criarUsuarioStub } from '../../inscricoes/inscricoes-do-processo.testing';
import { responderNomeDoProcesso } from '../classificacao.testing';
import { curso, detalheDoCalculo } from '../totais-do-calculo/calculo.testing';
import { SITUACOES_DO_VOCABULARIO } from './pessoas-do-calculo.testing';
import { PessoasDoCursoPage } from './pessoas-do-curso.page';

const BASE = 'http://localhost:5000';
const OFERTA = curso().ofertaCursoOrigemId;
export const CALCULO = `${BASE}/api/selecao/processos-seletivos/processo/produtos-previstos/produto/calculos-da-classificacao/calculo`;
export const PESSOAS = `${CALCULO}/cursos/${OFERTA}/pessoas`;
const SITUACOES = `${BASE}/api/selecao/vocabularios/situacoes-no-curso`;
export const TUDO = { podeVerNome: true, podeVerModalidade: true };

function configurar(pedirAceite: () => void, usuario: ReturnType<typeof criarUsuarioStub>): void {
  TestBed.configureTestingModule({
    imports: [PessoasDoCursoPage],
    providers: [
      provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
      { provide: AuthService, useValue: {} },
      { provide: AceitesPendentes, useValue: { solicitar: pedirAceite } },
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: UserContextService, useValue: usuario },
    ],
  });
}

/** A tela das pessoas de um curso, com a API simulada. */
export class TelaDasPessoas {
  readonly pedirAceite = vi.fn();
  readonly usuario = criarUsuarioStub();
  readonly controller: HttpTestingController;
  fixture!: ComponentFixture<PessoasDoCursoPage>;

  constructor() {
    configurar(this.pedirAceite, this.usuario);
    this.controller = TestBed.inject(HttpTestingController);
  }

  host(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  texto(): string {
    return this.host().textContent?.replace(/\s+/g, ' ') ?? '';
  }

  colunas(): string[] {
    return Array.from(
      this.host().querySelectorAll('thead th'),
      (th) => th.textContent?.trim() ?? '',
    );
  }

  botao(rotulo: string): HTMLButtonElement | undefined {
    return Array.from(this.host().querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === rotulo,
    );
  }

  async propagar(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    this.fixture.detectChanges();
    TestBed.tick();
    this.fixture.detectChanges();
  }

  private criar(filtros: Record<string, string>): void {
    this.fixture = TestBed.createComponent(PessoasDoCursoPage);
    const entradas = {
      id: 'processo',
      produtoId: 'produto',
      calculoId: 'calculo',
      ofertaId: OFERTA,
      ...filtros,
    };
    Object.entries(entradas).forEach(([nome, valor]) =>
      this.fixture.componentRef.setInput(nome, valor),
    );
  }

  async abrir(filtros: Record<string, string> = {}): Promise<void> {
    this.criar(filtros);
    await this.propagar();
    responderNomeDoProcesso(this.controller);
    this.controller.expectOne(SITUACOES).flush(SITUACOES_DO_VOCABULARIO);
    await this.propagar();
  }

  async responderCalculo(extra: object = TUDO): Promise<void> {
    this.controller.expectOne((r) => r.url === CALCULO).flush({ ...detalheDoCalculo(), ...extra });
    await this.propagar();
  }

  pedido() {
    return this.controller.expectOne((r) => r.url === PESSOAS);
  }

  async responder(linhas: readonly object[]): Promise<void> {
    this.pedido().flush(linhas, { headers: { 'X-Total-Count': `${linhas.length}` } });
    await this.propagar();
  }

  escolher(campo: string, valor: string): void {
    const selecao = this.host().querySelector(campo) as HTMLSelectElement;
    selecao.value = valor;
    selecao.dispatchEvent(new Event('change'));
  }
}
