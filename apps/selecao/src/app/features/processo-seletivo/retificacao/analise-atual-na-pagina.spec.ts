import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PapelDaPublicacaoPrevistaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
import {
  PROCESSO_ID,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
let http: HttpTestingController;
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);
const tela = () => fixture.nativeElement as HTMLElement;
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;
const botao = () =>
  [...tela().querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === 'Enviar retificação',
  );
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
function preencher(): void {
  preencherAto();
  publicacao().arquivos.edital.arquivos.set([arquivo]);
  fixture.detectChanges();
}
function preencherAto(): void {
  publicacao().ato.formulario.patchValue({
    motivo: 'Correção',
    ato: {
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: '2027',
      dataDoAto: { texto: '2027-01-15', incompleta: false },
      assinante: 'Reitoria',
    },
  });
}
const arquivo = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};
function responder(): void {
  http.expectOne(`${rota()}/analise`).flush({
    partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
    errors: [],
  });
}
async function iniciarAnalise(): Promise<void> {
  botao()?.click();
  fixture.detectChanges();
  responder();
  await atualizar();
}
function confirmar(): void {
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
async function mudarBase(): Promise<void> {
  const releitura = fixture.debugElement.injector.get(ReleituraDaRetificacao);
  const pendente = releitura.carregar();
  responderLeitura(http, PROCESSO_ID, documentoDaVersao('Processo', 4));
  await pendente;
  await atualizar();
}
const ciclo = {
  faseChave: 'fase',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
  rotulo: 'Resultado',
};
const mudancas = [
  [
    'documento',
    async () =>
      publicacao().edicao.aplicar((documento) => ({
        ...documento,
        identificacao: { ...documento.identificacao, nome: 'Alterado' },
      })),
  ],
  [
    'ciclos novos',
    async () => {
      publicacao().ciclos.receber([ciclo]);
      publicacao().ciclos.marcar(ciclo, true);
    },
  ],
  [
    'tipo do ato',
    async () => publicacao().ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue('EDITAL'),
  ],
  ['versão base', mudarBase],
] as const;
beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  fixture = iniciarPagina();
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
  preencher();
});
afterEach(() => http.verify());
async function concluirEnvio(): Promise<void> {
  await atualizar();
  http.expectNone(rota());
  confirmar();
  http.expectOne(rota()).flush(null, { status: 204, statusText: 'No Content' });
  await atualizar();
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
}
describe('validade da análise na página', () => {
  it.each(mudancas)('confere novamente após mudar %s', async (nome, mudar) => {
    await iniciarAnalise();
    await mudar();
    fixture.detectChanges();
    confirmar();
    http.expectNone(rota());
    const nova = http.expectOne(`${rota()}/analise`);
    if (nome === 'versão base') expect(nova.request.headers.get('If-Match')).toBe('"v4"');
    nova.flush({
      partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
      errors: [],
    });
    await concluirEnvio();
  });
});

describe('tipo do ato na análise', () => {
  it.each(['PORTARIA', ''])('envia apenas tipo conhecido: %s', async (tipo) => {
    publicacao().ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue(tipo);
    const corpo = publicacao().corpoDaAnalise();
    if (!corpo) throw new Error('Corpo ausente');
    const pendente = publicacao().analise.conferir(PROCESSO_ID, corpo, '"v3"');
    const requisicao = http.expectOne(`${rota()}/analise`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body.ato).toEqual(tipo ? { tipoAtoCodigo: tipo } : undefined);
    requisicao.flush({ partesAlteradas: [], errors: [] });
    await pendente;
  });
});
