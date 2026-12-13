import { ciclo } from './preliminares.testing';
import { identificadorDoCiclo } from './ciclos-novos-da-retificacao';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { TiposDeFaseApi, PrecedenciasFaseApi } from '@uniplus/shared-data/configuracao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { previstos } from '../publicacoes/publicacoes-do-processo.page.testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  iniciarPagina,
  montarPagina,
  PROCESSO_ID,
  responderAnalise,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let pagina: ReturnType<typeof iniciarPagina>;
let http: HttpTestingController;
const tela = () => pagina.nativeElement as HTMLElement;
const publicacao = () => pagina.debugElement.injector.get(PublicacaoDaRetificacao);
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;
const titulo = 'Banca nova em fase já concluída';
const detalhe =
  'A fase Prova objetiva já foi concluída; uma banca nova nela não pode ser incluída na retificação.';
const codigo = 'uniplus.selecao.retificacao.banca_nova_em_fase_concluida';
const falha = {
  status: 422,
  statusText: 'Recusado',
  headers: { 'Content-Type': 'application/problem+json' },
};

async function atualizar(): Promise<void> {
  await tick();
  pagina.detectChanges();
  await tick();
  pagina.detectChanges();
}
const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'PROVA',
  noMesmoMomentoDaAnterior: false,
  bancasRequeridas: [{ chave: 'banca-fase', tipoBancaCodigo: 'TIPO' }],
};
const etapa = {
  chave: 'etapa',
  nome: 'Prova',
  bancas: [{ chave: 'banca-etapa', tipoBancaCodigo: 'TIPO' }],
};
const ato = {
  tipoAtoCodigo: 'PORTARIA',
  orgao: 'Reitoria',
  serie: '1',
  ano: '2027',
  dataDoAto: { texto: '2027-01-15', incompleta: false },
  assinante: 'Reitoria',
};
const edital = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};
function prepararDocumento(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { fases: [fase] },
    etapas: [etapa],
  }));
}
function preencher(): void {
  publicacao().ato.formulario.patchValue({ motivo: 'Correção', ato });
  publicacao().arquivos.edital.arquivos.set([edital]);
  pagina.detectChanges();
}
const provedores = [
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
  TiposDeFaseApi,
  PrecedenciasFaseApi,
  TiposAtoApi,
];
beforeEach(async () => {
  montarPagina(provedores);
  http = TestBed.inject(HttpTestingController);
  pagina = iniciarPagina();
  document.body.appendChild(tela());
  responderLeitura(http, PROCESSO_ID);
  responderConsultas();
  await atualizar();
  responderConsultas();
  await atualizar();
  prepararDocumento();
  preencher();
});
function responderConsultas(): void {
  for (const pedido of http.match(() => true)) {
    const endereco = pedido.request.url;
    if (endereco.endsWith('/produtos-previstos')) {
      pedido.flush({ ...previstos(), numeroDaVersao: 3 });
    } else if (endereco.endsWith('/snapshot-vigente')) pedido.flush({ atoId: 'ato' });
    else if (endereco.endsWith('/atos')) pedido.flush([{ id: 'ato', anexos: [] }]);
    else pedido.flush([]);
  }
}
afterEach(() => {
  tela().remove();
  http
    .match(() => true)
    .forEach((pedido) => pedido.flush(null, { status: 503, statusText: 'Falha' }));
  http.verify();
});
async function recusar(origem: string, campo: string, resposta = problema(campo)): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  if (origem === 'envio') {
    await responderAnalise(http);
    pagina.detectChanges();
    tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  }
  http.expectOne(origem === 'envio' ? rota() : `${rota()}/analise`).flush(resposta, falha);
  await atualizar();
}
function problema(campo: string) {
  return {
    type: 'about:blank',
    traceId: '',
    status: 422,
    code: codigo,
    title: titulo,
    detail: detalhe,
    errors: [{ field: campo, code: codigo, message: titulo }],
  };
}
function problemaDoCiclo(codigoDaRecusa: string) {
  const campo = 'ciclosNovos[0]';
  return {
    ...problema(campo),
    code: codigoDaRecusa,
    title: 'Ciclo recusado',
    detail: 'Detalhe fictício do ciclo',
    errors: [{ field: campo, code: codigoDaRecusa, message: 'Ciclo recusado' }],
  };
}
function prepararCiclo(): void {
  publicacao().ciclos.receber([{ ...ciclo, rotulo: 'Resultado fictício' }]);
  publicacao().ciclos.marcar(ciclo, true);
  pagina.detectChanges();
}
it.each([
  ['análise', 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado'],
  ['envio', 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado'],
  ['análise', 'uniplus.selecao.retificacao.ciclo_novo_de_item_sem_preliminar_aberto'],
  ['envio', 'uniplus.selecao.retificacao.ciclo_novo_de_item_sem_preliminar_aberto'],
])('aponta o ciclo na %s para %s', async (origem, codigoDaRecusa) => {
  prepararCiclo();
  const campo = 'ciclosNovos[0]';
  const resposta = problemaDoCiclo(codigoDaRecusa);
  await recusar(origem, campo, resposta);
  const identificador = identificadorDoCiclo(ciclo);
  expect(document.getElementById(`${identificador}-recusas`)?.textContent).toContain(
    'Ciclo recusado',
  );
  expect(document.getElementById(`${identificador}-recusas`)?.textContent).toContain(
    'Detalhe fictício do ciclo',
  );
  expect(document.activeElement?.id).toBe(identificador);
});
function problemaDoAto() {
  return {
    ...problema('ato'),
    code: 'uniplus.publicacoes.ato_normativo.ato_ja_retificado',
    title: 'Ato recusado',
    detail: 'Detalhe fictício do ato',
    errors: [
      {
        field: 'ato',
        code: 'uniplus.publicacoes.ato_normativo.ato_ja_retificado',
        message: 'Ato recusado',
      },
    ],
  };
}
it.each(['análise', 'envio'])('aponta o ato retificado na %s', async (origem) => {
  const campo = 'ato';
  const resposta = problemaDoAto();
  await recusar(origem, campo, resposta);
  expect(tela().querySelector('#retificacao-ato-recusas')?.textContent).toContain('Ato recusado');
  expect(tela().querySelector('#retificacao-ato-recusas')?.textContent).toContain(
    'Detalhe fictício do ato',
  );
  expect(document.activeElement?.id).toBe('retificacao-tipoAtoCodigo');
});
