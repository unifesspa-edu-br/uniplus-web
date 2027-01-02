import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { ProblemDetails } from '@uniplus/shared-core/http';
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
  bancas: [
    { chave: 'primeira-banca', tipoBancaCodigo: 'TIPO' },
    { chave: 'banca-etapa', tipoBancaCodigo: 'TIPO' },
  ],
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
    formularios: [{ codigo: 'FORMULARIO', faseChave: 'fase', titulo: 'Formulário fictício' }],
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
async function recusar(
  origem: string,
  campo: string,
  resposta: ProblemDetails = problema(campo),
): Promise<void> {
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
const recusas = [
  { field: '/etapas/0/bancas/1', code: 'banca', message: 'Banca recusada' },
  {
    field: '/formularios/0/etapaProdutoraChave',
    code: 'formulario',
    message: 'Formulário recusado',
  },
  {
    field: '/cronograma/fases/0',
    code: 'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio',
    message: 'Formulário obrigatório ausente',
  },
];
function conferirOrdem(): void {
  const resumo = tela().querySelector('#resumo-da-falha')?.textContent ?? '';
  expect(resumo.indexOf('Banca recusada')).toBeGreaterThanOrEqual(0);
  expect(resumo.indexOf('Banca recusada')).toBeLessThan(resumo.indexOf('Formulário recusado'));
  expect(resumo.indexOf('Formulário recusado')).toBeLessThan(resumo.indexOf('Grave o formulário'));
}
it.each(['análise', 'envio'])('mostra três recusas simultâneas na %s', async (origem) => {
  await recusar(origem, recusas[0].field, { ...problema(recusas[0].field), errors: recusas });
  conferirOrdem();
  const banca = tela().querySelector('[data-chave-da-banca="banca-etapa"]');
  expect(banca?.textContent).toContain('Banca recusada');
  expect(tela().querySelector('#formulario-pre-analise-recusa-0')?.textContent).toContain(
    'Formulário recusado',
  );
  expect(tela().querySelector('#retificacao-parte-fase')?.textContent).toContain(
    'Grave o formulário',
  );
  expect(document.activeElement).toBe(banca);
});

it('preserva código e endereço das demais recusas no resumo misto', async () => {
  const errors = [recusas[2], recusas[0], { code: 'sem.campo', message: 'Sem campo' }];
  const type = `https://exemplo.org/erros/${codigo}`;
  await recusar('análise', recusas[2].field, { ...problema(recusas[2].field), type, errors });
  const resumo = tela().querySelector('#resumo-da-falha');
  expect(resumo?.textContent).toContain('sem.campo');
  expect(resumo?.querySelector('a[href="https://exemplo.org/erros/sem.campo"]')).not.toBeNull();
});

it.each(['análise', 'envio'])(
  'foca o formulário obrigatório quando é a primeira recusa na %s',
  async (origem) => {
    const errors = [recusas[2], recusas[0]];
    await recusar(origem, recusas[2].field, { ...problema(recusas[2].field), errors });
    expect(document.activeElement?.closest('#retificacao-parte-fase')).not.toBeNull();
  },
);

it('liga cada causa da análise concluída à página que ela informa', async () => {
  const paginaDe = (causa: string) => `https://exemplo.org/erros/${causa}`;
  const errors = [recusas[2], recusas[0], { code: 'sem.campo', message: 'Sem campo' }];
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  http.expectOne(`${rota()}/analise`).flush({
    partesAlteradas: [],
    errors: errors.map((causa) => ({ ...causa, type: paginaDe(causa.code) })),
  });
  await atualizar();
  const resumo = tela().querySelector('#resumo-da-falha');
  expect(resumo?.textContent).toContain('Sem campo');
  expect(resumo?.textContent).toContain('sem.campo');
  expect(resumo?.querySelector(`a[href="${paginaDe('sem.campo')}"]`)).not.toBeNull();
  const banca = tela().querySelector('[data-chave-da-banca="banca-etapa"]');
  expect(banca?.querySelector(`a[href="${paginaDe('banca')}"]`)).not.toBeNull();
});
