import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  PROCESSO_ID,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let http: HttpTestingController;
let pagina: ReturnType<typeof iniciarPagina>;
let publicacao: PublicacaoDaRetificacao;

const edital = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};

function prepararEdital(): void {
  publicacao.arquivos.somenteConsulta.set(false);
  publicacao.arquivos.edital.arquivos.set([edital]);
  publicacao.ato.formulario.controls.ato.controls.ano.setValue('2027');
}

beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  pagina = iniciarPagina();
  publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
  responderLeitura(http, PROCESSO_ID, documentoDaVersao('Processo'));
  prepararEdital();
  await tick();
  pagina.detectChanges();
});
afterEach(() => http.verify());

const faseNova = {
  chave: 'nova',
  tipoFaseCodigo: 'TIPO',
  noMesmoMomentoDaAnterior: false,
  inicio: '2027-01-01T12:00:00Z',
};

function incluirPartes(): void {
  publicacao.edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { fases: [faseNova] },
    etapas: [{ chave: 'etapa-nova', faseChave: 'nova', inicio: '2027-01-01T12:00:00Z' }],
  }));
  pagina.detectChanges();
}

function digitar(chave: string): void {
  const campo = pagina.nativeElement.querySelector(
    `#retificacao-parte-${chave} input[type="datetime-local"]`,
  ) as HTMLInputElement;
  campo.value = '2027-02-03T09:00:00';
  campo.dispatchEvent(new Event('input'));
  pagina.detectChanges();
}

async function analisar() {
  const corpo = publicacao.corpoDaAnalise();
  if (!corpo) throw new Error('Pedido ausente');
  const analise = publicacao.analise.conferir(PROCESSO_ID, corpo, '"v3"');
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes/analise`);
  requisicao.flush({ partesAlteradas: [], errors: [] });
  await analise;
  return requisicao.request.body.configuracao;
}

async function enviar() {
  const pedido = publicacao.pedido();
  if (!pedido) throw new Error('Pedido ausente');
  const envio = publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  requisicao.flush(null, { status: 204, statusText: 'No Content' });
  await envio;
  return requisicao.request.body.configuracao;
}

it.each([
  ['fase', 'nova'],
  ['etapa', 'etapa-nova'],
])('leva a data digitada da %s nova à análise e ao envio', async (tipo, chave) => {
  incluirPartes();
  digitar(chave);
  const analisada = await analisar();
  const enviada = await enviar();
  expect(tipo === 'fase' ? analisada.cronograma.fases[0].inicio : analisada.etapas[0].inicio).toBe(
    '2027-02-03T12:00:00Z',
  );
  expect(tipo === 'fase' ? enviada.cronograma.fases[0].inicio : enviada.etapas[0].inicio).toBe(
    '2027-02-03T12:00:00Z',
  );
});
