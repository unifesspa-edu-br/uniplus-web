import { type EnvironmentProviders, type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, vi } from 'vitest';
import { AuthService, IR_A_PAGINA_INICIAL_PUBLICA } from '@uniplus/shared-auth/bootstrap';
import { GEO_BASE_PATH } from '@uniplus/shared-data/geo';
import type { RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';

import { INSCRICAO_ROUTES } from '../inscricao.routes';
import {
  ApiDoRecursoSimulada,
  IDENTIFICACAO,
  JUSTIFICATIVA,
  PROVEDORES_DO_RECURSO,
} from './recurso.testing';

const { processoSeletivoId, prazoDeRecursoId } = IDENTIFICACAO;
export const ENDERECO_DA_LISTA = `/inscricao/${processoSeletivoId}/recursos`;
export const ENDERECO_DO_RECURSO = `${ENDERECO_DA_LISTA}/${prazoDeRecursoId}`;

function provedoresDasPaginas(irAPaginaInicial: () => void): (Provider | EnvironmentProviders)[] {
  const rotas = [{ path: 'inscricao', children: INSCRICAO_ROUTES }];
  return [
    ...PROVEDORES_DO_RECURSO,
    provideRouter(rotas, withComponentInputBinding()),
    { provide: GEO_BASE_PATH, useValue: 'http://geo.teste' },
    { provide: IR_A_PAGINA_INICIAL_PUBLICA, useValue: irAPaginaInicial },
    { provide: AuthService, useValue: { sessaoEncerrada: signal(false) } },
  ];
}

/** As páginas do recurso abertas pelas rotas de verdade, com a API e a sessão simuladas. */
export class CenarioDasPaginas extends ApiDoRecursoSimulada {
  readonly sessaoEncerrada = TestBed.inject(AuthService).sessaoEncerrada;

  private constructor(private readonly navegador: RouterTestingHarness) {
    super();
  }

  static async preparar(irAPaginaInicial = (): void => undefined): Promise<CenarioDasPaginas> {
    TestBed.configureTestingModule({ providers: provedoresDasPaginas(irAPaginaInicial) });
    const cenario = new CenarioDasPaginas(await RouterTestingHarness.create());
    document.body.append(cenario.raiz);
    return cenario;
  }

  get raiz(): HTMLElement {
    return this.navegador.fixture.nativeElement as HTMLElement;
  }

  get tela(): HTMLElement {
    return this.navegador.routeNativeElement as HTMLElement;
  }

  encerrar(): void {
    this.raiz.remove();
  }

  async ir(endereco: string): Promise<void> {
    await this.navegador.navigateByUrl(endereco);
  }

  async atualizar(): Promise<void> {
    this.navegador.detectChanges();
    await esperarUmTurno();
    this.navegador.detectChanges();
  }

  /** Espera a página que a navegação carrega sob demanda. */
  async esperarPagina(titulo: string): Promise<void> {
    await vi.waitFor(async () => {
      await this.atualizar();
      expect(textoDe(this.tela.querySelector('h1'))).toBe(titulo);
    });
  }

  async abrirParaApresentar(situacao?: RecursoDaInscricaoDto): Promise<void> {
    await this.ir(ENDERECO_DO_RECURSO);
    this.responderAberturaParaApresentar(situacao);
    await this.atualizar();
  }

  async abrirParaAlterar(versao: number, situacao?: RecursoDaInscricaoDto): Promise<void> {
    await this.ir(ENDERECO_DO_RECURSO);
    this.responderAberturaParaAlterar(versao, situacao);
    await this.atualizar();
  }

  /** O botão ou o link pelo começo do texto visível. */
  acao(texto: string): HTMLElement | undefined {
    const acoes = this.tela.querySelectorAll<HTMLElement>('button, a');
    return [...acoes].find((a) => textoDe(a).startsWith(texto));
  }

  async clicar(texto: string): Promise<void> {
    const acao = this.acao(texto);
    if (!acao) throw new Error(`a tela não mostra "${texto}"`);
    acao.click();
    await this.atualizar();
  }

  get justificativa(): HTMLTextAreaElement {
    const campo = this.tela.querySelector<HTMLTextAreaElement>(
      `[data-campo="${JUSTIFICATIVA}"] textarea`,
    );
    if (!campo) throw new Error('o formulário não mostra a justificativa');
    return campo;
  }

  async escrever(texto: string): Promise<void> {
    this.justificativa.value = texto;
    this.justificativa.dispatchEvent(new Event('input'));
    await this.atualizar();
  }

  /** Avança até a última seção e aceita o termo, que é o que falta para enviar. */
  async irAoEnvio(): Promise<void> {
    await this.clicar('Avançar para');
    const aceite = this.tela.querySelector<HTMLInputElement>(
      'insc-formulario-do-candidato input[type="checkbox"]',
    );
    if (aceite && !aceite.checked) aceite.click();
    await this.atualizar();
  }

  /** O texto que descreve o elemento, pelos identificadores que ele aponta. */
  descricaoDe(elemento: Element | null | undefined): string {
    const ids = elemento?.getAttribute('aria-describedby')?.split(' ') ?? [];
    return ids.map((id) => textoDe(document.getElementById(id))).join(' ');
  }
}

export function textoDe(elemento: Element | null | undefined): string {
  return (elemento?.textContent ?? '').replace(/\s+/g, ' ').trim();
}
