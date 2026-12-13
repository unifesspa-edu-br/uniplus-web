import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  responderAnalise,
  PROCESSO_ID,
  montarPagina,
  iniciarPagina,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';
let parametros: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
let controleDeRequisicoes: HttpTestingController;
let pagina: ComponentFixture<RetificacaoDoProcessoPage>;
const tela = () => pagina.nativeElement as HTMLElement;
const publicacao = () => pagina.debugElement.injector.get(PublicacaoDaRetificacao);
const botao = (texto: string) =>
  [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
async function atualizar(): Promise<void> {
  await tick();
  pagina.detectChanges();
  await tick();
  pagina.detectChanges();
}
async function abrir(id: string): Promise<void> {
  responderLeitura(controleDeRequisicoes, id);
  await atualizar();
}
function preencher(): void {
  const { ato } = publicacao();
  ato.formulario.controls.motivo.setValue('Correção das datas');
  ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue('PORTARIA');
  ato.formulario.controls.ato.controls.orgao.setValue('Reitoria');
  ato.formulario.controls.ato.controls.serie.setValue('1');
  ato.formulario.controls.ato.controls.ano.setValue('2027');
  ato.formulario.controls.ato.controls.dataDoAto.setValue({
    texto: '2027-01-15',
    incompleta: false,
  });
  ato.formulario.controls.ato.controls.assinante.setValue('Reitoria');
  preencherEdital();
  pagina.detectChanges();
}
function preencherEdital(): void {
  publicacao().arquivos.edital.arquivos.set([
    {
      id: 'edital',
      nome: 'Edital',
      nomeArquivo: 'edital.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
}
async function confirmar(): Promise<void> {
  botao('Enviar retificação')?.click();
  pagina.detectChanges();
  await responderAnalise(controleDeRequisicoes);
  pagina.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  pagina.detectChanges();
}
const pedido = () => controleDeRequisicoes.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
const faseComBancas = {
  chave: 'fase',
  tipoFaseCodigo: 'INSCRICAO',
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [
    { chave: 'primeira', tipoBancaCodigo: 'TIPO' },
    { chave: 'segunda', tipoBancaCodigo: 'TIPO' },
  ],
};
const recusasDeBancas = [
  {
    field: '/cronograma/fases/0/bancasRequeridas/1/integrantes',
    code: 'erro',
    message: 'Segunda banca',
  },
  {
    field: '/cronograma/fases/0/bancasRequeridas/0/integrantes',
    code: 'erro',
    message: 'Primeira banca',
  },
];
function prepararBancas(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { fases: [faseComBancas] },
  }));
}

const respostaDeRecusa = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'Content-Type': 'application/problem+json' },
};

function responderComRecusas(errors: { field: string; code: string; message: string }[]): void {
  const problema = {
    type: 'about:blank',
    traceId: '',
    title: 'Confira',
    code: 'uniplus.selecao.recusa',
    status: 422,
    errors,
  };
  pedido().flush(problema, respostaDeRecusa);
}

function concluirConsultasDasBancas(): void {
  controleDeRequisicoes
    .match(() => true)
    .forEach((requisicao) =>
      requisicao.flush(null, { status: 503, statusText: 'Service Unavailable' }),
    );
}

beforeEach(async () => {
  parametros = new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID }));
  montarPagina([
    { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => true } },
    { provide: ActivatedRoute, useValue: { paramMap: parametros } },
  ]);
  controleDeRequisicoes = TestBed.inject(HttpTestingController);
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  pagina = iniciarPagina();
  await abrir(PROCESSO_ID);
});
afterEach(() => controleDeRequisicoes.verify());
describe('foco da primeira recusa de banca', () => {
  it.each([true, false])('respeita a primeira banca presente: %s', async (presente) => {
    document.body.appendChild(tela());
    prepararBancas();
    preencher();
    await confirmar();
    if (!presente) retirarSegundaBanca();
    responderComRecusas([...recusasDeBancas, recusasDeBancas[1]]);
    await atualizar();
    conferirFoco(presente);
    concluirConsultasDasBancas();
    tela().remove();
  });
});
function retirarSegundaBanca(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [{ ...faseComBancas, bancasRequeridas: [faseComBancas.bancasRequeridas[0]] }],
    },
  }));
}

function conferirFoco(presente: boolean): void {
  const seletor = presente ? '[data-chave-da-banca="segunda"]' : '[data-ordem-da-recusa="0"]';
  const destino = tela().querySelector(seletor);
  expect(destino).not.toBeNull();
  expect(document.activeElement).toBe(destino);
}
