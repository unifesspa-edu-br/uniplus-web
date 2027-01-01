import type { TestRequest } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  type RascunhoDaConvocacaoRequest,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

import { RESPONDIDA, campoDe, passos } from '../formulario/inscricao-do-candidato.page.testing';
import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { formularioComGrupo } from '../formulario/recusa-de-grupo.page.testing';
import { CenarioDaConvocacao, PEDIDO, formularioAberto } from './convocacao.testing';
import { FormularioDaConvocacaoPage } from './formulario-da-convocacao.page';

/** A habilitação que também pergunta a escola e as pessoas da família. */
export const COM_FAMILIA = comCampoColetado(
  { ...formularioComGrupo(), codigo: 'HABILITACAO' },
  campoColetado('ESCOLA', 'Escola do ensino médio', TipoDeCampoCodigo.TEXTO, { ordem: 9 }),
);

const RESPOSTAS = { ...RESPONDIDA.respostas, ESCOLA: 'Escola Antiga' };
const FAMILIA = [
  { id: 'um', respostas: { RENDA: 100 } },
  { id: 'dois', respostas: { RENDA: 200 } },
];

/** O formulário com família como a API o devolve, na revisão dada. */
export function abertoComFamilia(
  revisao: number,
  { respostas, ...ajustes }: Partial<FormularioDaConvocacaoDto> = {},
): FormularioDaConvocacaoDto {
  return formularioAberto({
    formulario: COM_FAMILIA,
    respostas: { ...RESPOSTAS, ...respostas },
    grupos: { FAMILIA },
    eTag: `"revisao-${revisao}"`,
    ...ajustes,
  });
}

export function semEspacos(elemento: Element | null | undefined): string {
  return elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/** A página da convocação na tela, com o que a pessoa faz nela. */
export class PaginaDaConvocacao {
  readonly cenario = new CenarioDaConvocacao();
  readonly errosRegistrados = vi.fn();
  readonly fixture: ComponentFixture<FormularioDaConvocacaoPage>;
  readonly tela: HTMLElement;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        ...this.cenario.provedores(),
        provideRouter([{ path: '**', children: [] }]),
        { provide: ErrorHandler, useValue: { handleError: this.errosRegistrados } },
      ],
    });
    this.fixture = TestBed.createComponent(FormularioDaConvocacaoPage);
    this.tela = this.fixture.nativeElement as HTMLElement;
    document.body.append(this.tela);
    this.irAoEndereco();
  }

  mudarConvocacao(convocacaoId: string): void {
    this.fixture.componentRef.setInput('convocacaoId', convocacaoId);
    this.fixture.detectChanges();
  }

  private irAoEndereco(): void {
    this.fixture.componentRef.setInput('processoId', PEDIDO.processoSeletivoId);
    this.fixture.componentRef.setInput('convocacaoId', PEDIDO.convocacaoId);
    this.fixture.componentRef.setInput('codigo', PEDIDO.formularioCodigo);
    this.fixture.detectChanges();
  }

  abrir(aberto: FormularioDaConvocacaoDto = abertoComFamilia(1)): void {
    this.cenario.responder(aberto);
    this.fixture.detectChanges();
  }

  encerrar(): void {
    this.cenario.conferirPedidos();
    this.fixture.destroy();
    this.tela.remove();
  }

  botao(nome: string): HTMLButtonElement | undefined {
    return [...this.tela.querySelectorAll('button')].find((b) => semEspacos(b) === nome);
  }

  clicar(nome: string): void {
    const botao = this.botao(nome);
    if (!botao) throw new Error(`Botão «${nome}» não encontrado`);
    botao.click();
    this.fixture.detectChanges();
  }

  digitar(dado: string, valor: string): void {
    const campo = campoDe(this.tela, dado);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    this.fixture.detectChanges();
  }

  valorDe(dado: string): string {
    return campoDe(this.tela, dado).value;
  }

  irAoPasso(nome: string): void {
    passos(this.tela)
      .find((p) => semEspacos(p).includes(nome))
      ?.click();
    this.fixture.detectChanges();
  }

  /** Aciona o botão e devolve o pedido que saiu, ainda sem resposta. */
  salvar(botao = 'Salvar rascunho'): TestRequest {
    this.clicar(botao);
    return this.cenario.pedidoDeSalvar();
  }

  /** Vai à última seção, aciona o botão e devolve o envio que saiu, ainda sem resposta. */
  enviar(botao = 'Enviar formulário'): TestRequest {
    this.irAoPasso('Revisão');
    this.clicar(botao);
    return this.cenario.pedidoDeEnviar();
  }

  responder(pedido: TestRequest, ...resposta: Parameters<TestRequest['flush']>): void {
    pedido.flush(...resposta);
    this.fixture.detectChanges();
  }

  /** O grupo que recebe o foco com o resultado da gravação. */
  resultado(nome = 'Resultado do salvamento'): HTMLElement | null {
    return this.tela.querySelector(`[role="group"][aria-label="${nome}"]`);
  }

  alerta(titulo: string): Element | undefined {
    return [...this.tela.querySelectorAll('.alert')].find(
      (a) => semEspacos(a.querySelector('.alert__title')) === titulo,
    );
  }

  avisoDoVinculo(): HTMLElement | null {
    return this.tela.querySelector('[role="group"][aria-label="Vínculo de graduação"]');
  }

  anuncios(): string {
    return [...this.tela.querySelectorAll('ui-regiao-de-aviso')].map(semEspacos).join(' ');
  }
}

export function corpoDe(pedido: TestRequest): RascunhoDaConvocacaoRequest {
  return pedido.request.body as RascunhoDaConvocacaoRequest;
}
