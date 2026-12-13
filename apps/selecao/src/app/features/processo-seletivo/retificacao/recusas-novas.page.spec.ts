import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
  "A fase 'segunda' já foi concluída; uma banca nova nela não pode ser incluída na retificação.";
const fases = [
  { chave: 'primeira', tipoFaseCodigo: 'PRIMEIRA', noMesmoMomentoDaAnterior: false },
  {
    chave: 'segunda',
    tipoFaseCodigo: 'SEGUNDA',
    noMesmoMomentoDaAnterior: false,
    bancasRequeridas: [{ chave: 'banca-nova', tipoBancaCodigo: 'TIPO' }],
  },
];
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
const respostaDeRecusa = {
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
function prepararDocumento(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { fases },
    etapas: [
      { chave: 'etapa-primeira', nome: 'Primeira' },
      { chave: 'etapa-segunda', nome: 'Segunda' },
    ],
  }));
}
function preencher(): void {
  publicacao().ato.formulario.patchValue({ motivo: 'Correção', ato });
  publicacao().arquivos.edital.arquivos.set([edital]);
  pagina.detectChanges();
}
beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  pagina = iniciarPagina();
  document.body.appendChild(tela());
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
  prepararDocumento();
  preencher();
});
afterEach(() => {
  tela().remove();
  http
    .match(() => true)
    .forEach((requisicao) => requisicao.flush(null, { status: 503, statusText: 'Falha' }));
  http.verify();
});

function erro(campo: string, codigo: string) {
  return {
    field: campo,
    code: codigo,
    message: campo.includes('bancasRequeridas') ? `${titulo} — ${detalhe}` : titulo,
    identificadores: identificadores(campo),
  };
}
function identificadores(campo: string) {
  const etapa = campo.startsWith('/etapas');
  const parte = {
    lista: etapa ? 'etapas' : 'fases',
    identificador: etapa ? 'etapa-segunda' : 'segunda',
  };
  return campo.includes('bancasRequeridas')
    ? [parte, { lista: 'bancasRequeridas', identificador: 'banca-nova' }]
    : [parte];
}
async function recusar(origem: string, campo: string, codigo: string): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  if (origem === 'análise')
    http
      .expectOne(`${rota()}/analise`)
      .flush({ partesAlteradas: [], errors: [erro(campo, codigo)] });
  else await recusarEnvio(campo, codigo);
  await atualizar();
}
async function recusarEnvio(campo: string, codigo: string): Promise<void> {
  await responderAnalise(http);
  pagina.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  const resposta = {
    type: 'about:blank',
    traceId: '',
    status: 422,
    code: codigo,
    title: titulo,
    detail: detalhe,
    errors: [{ ...erro(campo, codigo), message: titulo }],
  };
  http.expectOne(rota()).flush(resposta, respostaDeRecusa);
}

describe('recusas de inclusão', () => {
  it.each([
    ['análise', 'inicio'],
    ['análise', 'fim'],
    ['envio', 'inicio'],
    ['envio', 'fim'],
  ])('aponta a segunda fase na %s: %s', async (origem, campo) => {
    await recusar(
      origem,
      `/cronograma/fases/1/${campo}`,
      'uniplus.selecao.retificacao.fase_nova_ja_iniciada',
    );
    expect(tela().querySelector(`#retificacao-fase-1-${campo}-recusas`)?.textContent).toContain(
      titulo,
    );
    expect(tela().querySelector(`#retificacao-fase-0-${campo}-recusas`)?.textContent).not.toContain(
      titulo,
    );
    expect(document.activeElement?.id).toBe(`retificacao-fase-1-${campo}`);
  });
  it.each(['análise', 'envio'])('aponta a segunda etapa na %s', async (origem) => {
    await recusar(
      origem,
      '/etapas/1/faseCodigo',
      'uniplus.selecao.retificacao.etapa_nova_em_fase_iniciada',
    );
    expect(tela().querySelector('#retificacao-parte-etapa-segunda')?.textContent).toContain(titulo);
    expect(tela().querySelector('#retificacao-parte-etapa-primeira')?.textContent).not.toContain(
      titulo,
    );
    expect(document.activeElement?.id).toBe('retificacao-parte-etapa-segunda');
  });
  it.each(['análise', 'envio'])('aponta a banca nova na %s', async (origem) => {
    await recusar(
      origem,
      '/cronograma/fases/1/bancasRequeridas/0',
      'uniplus.selecao.retificacao.banca_nova_em_fase_concluida',
    );
    const banca = tela().querySelector('[data-chave-da-banca="banca-nova"]');
    expect(banca?.textContent).toContain(titulo);
    expect(banca?.textContent).toContain(detalhe);
    expect(document.activeElement).toBe(banca);
  });
});
