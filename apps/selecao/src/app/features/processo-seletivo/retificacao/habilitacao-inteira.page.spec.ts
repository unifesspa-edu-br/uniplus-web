import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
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
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let pagina: ReturnType<typeof iniciarPagina>;
let http: HttpTestingController;
const tela = () => pagina.nativeElement as HTMLElement;
const publicacao = () => pagina.debugElement.injector.get(PublicacaoDaRetificacao);
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;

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
const habilitacao = {
  cronograma: { fases: [{ ...fase, chave: 'habilitacao', tipoFaseCodigo: 'HABILITACAO' }] },
  etapas: [{ ...etapa, chave: 'conferencia', faseChave: 'habilitacao' }],
  formularios: [
    { codigo: 'FORMULARIO', faseChave: 'habilitacao', etapaProdutoraChave: 'conferencia' },
  ],
  documentosExigidos: {
    exigencias: [
      {
        chave: 'documento',
        obrigatorio: true,
        faseChave: 'habilitacao',
        etapaChave: 'conferencia',
        formularioCodigo: 'FORMULARIO',
      },
    ],
  },
};
function editarHabilitacao(): void {
  publicacao().edicao.aplicar((documento) => ({ ...documento, ...habilitacao }));
  pagina.detectChanges();
}
function conferirHabilitacao(configuracao: DocumentoDaConfiguracao): void {
  expect(configuracao.cronograma).toEqual(habilitacao.cronograma);
  expect(configuracao.etapas).toEqual(habilitacao.etapas);
  expect(configuracao.formularios).toEqual(habilitacao.formularios);
  expect(configuracao.documentosExigidos).toEqual(habilitacao.documentosExigidos);
}
function clicarParaAnalisar(): void {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
}
async function analisarHabilitacao() {
  editarHabilitacao();
  clicarParaAnalisar();
  const analise = http.expectOne(`${rota()}/analise`);
  const configuracao = analise.request.body.configuracao;
  conferirHabilitacao(configuracao);
  analise.flush({
    partesAlteradas: [{ codigo: 'fase', nome: 'Habilitação', ponteiro: '/cronograma' }],
    errors: [],
  });
  await atualizar();
  return configuracao;
}
async function enviarHabilitacao(configuracao: DocumentoDaConfiguracao) {
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  const envio = http.expectOne(rota());
  expect(envio.request.body.configuracao).toEqual(configuracao);
  expect(envio.request.body.motivo).toBe('Correção');
  expect(envio.request.body.ato.tipoAtoCodigo).toBe('PORTARIA');
  expect(envio.request.body.documentoEditalId).toBe('documento');
  envio.flush(null, { status: 204, statusText: 'No Content' });
  await atualizar();
}
it('analisa e envia a habilitação inteira em um ato e relê a publicação', async () => {
  const configuracao = await analisarHabilitacao();
  await enviarHabilitacao(configuracao);
  responderLeitura(http, PROCESSO_ID, { ...configuracao, versao: 4 });
  responderConsultas();
  await atualizar();
  expect(tela().textContent).toContain('versão 4');
  expect(publicacao().edicao.base()?.versao).toBe(4);
  expect(tela().querySelector('input, select, textarea, fieldset')).toBeNull();
});
