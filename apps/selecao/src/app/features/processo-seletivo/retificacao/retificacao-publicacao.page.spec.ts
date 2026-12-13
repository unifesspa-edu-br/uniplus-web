import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { carregarEsquemasDoDocumento } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listarDatas } from './datas-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  responderAnalise,
  PROCESSO_ID,
  OUTRO_PROCESSO_ID,
  documentoDaVersao,
  montarPagina,
  iniciarPagina,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';
let parametros: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
let http: HttpTestingController;
let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
const tela = () => fixture.nativeElement as HTMLElement;
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);
const botao = (texto: string) =>
  [...tela().querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
async function abrir(id: string): Promise<void> {
  responderLeitura(http, id);
  await atualizar();
}
function preencher(): void {
  const { ato, arquivos } = publicacao();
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
  arquivos.edital.arquivos.set([
    {
      id: 'edital',
      nome: 'Edital',
      nomeArquivo: 'edital.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
  fixture.detectChanges();
}
function registrarDataIncompleta(incompleta: boolean): void {
  const edicao = publicacao().edicao;
  edicao.aplicar(
    (documento) =>
      documento && { ...documento, etapas: [{ chave: 'etapa', nome: 'Etapa fictícia' }] },
  );
  const documento = edicao.documento();
  if (!documento) throw new Error('Documento ausente');
  edicao.datas.grupo(listarDatas(documento)[0]).controls.inicio.setValue({ texto: '', incompleta });
}
async function confirmar(): Promise<void> {
  botao('Enviar retificação')?.click();
  fixture.detectChanges();
  await responderAnalise(http);
  fixture.detectChanges();
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
const pedido = () => http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
function prepararFase(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [{ chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false }],
    },
  }));
}
function conferirControlesBloqueados(conjunto: Element | null): void {
  const controles = [...tela().querySelectorAll('input, select, textarea')];
  expect(controles.every((controle) => conjunto?.contains(controle))).toBe(true);
  for (const seletor of [
    '#retificacao-fase-0-inicio',
    '#retificacao-motivo',
    '#retificacao-dataDoAto',
    'input[name="retificacao-anexos"]',
  ]) {
    expect(conjunto?.querySelector(seletor)).not.toBeNull();
  }
}
beforeEach(async () => {
  parametros = new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID }));
  montarPagina([
    { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => true } },
    { provide: ActivatedRoute, useValue: { paramMap: parametros } },
  ]);
  http = TestBed.inject(HttpTestingController);
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  fixture = iniciarPagina();
  await abrir(PROCESSO_ID);
});
afterEach(() => http.verify());
describe('publicação da retificação', () => {
  it('impede publicar data vazia preenchida pela metade sem evento input', async () => {
    preencher();
    const edicao = publicacao().edicao;
    edicao.aplicar((documento) => ({
      ...documento,
      etapas: [{ chave: 'etapa', nome: 'Etapa fictícia' }],
    }));
    fixture.detectChanges();
    const campo = tela().querySelector('#retificacao-etapa-0-inicio') as HTMLInputElement;
    expect(campo.value).toBe('');
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await confirmar();
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain(
      'Complete a data e a hora.',
    );
    http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  });
  it('bloqueia os campos durante o envio', async () => {
    prepararFase();
    preencher();
    await confirmar();
    fixture.detectChanges();
    const conjunto = tela().querySelector('fieldset[disabled][inert]');
    expect(conjunto).not.toBeNull();
    conferirControlesBloqueados(conjunto);
    pedido().flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    responderLeitura(http, PROCESSO_ID);
    await atualizar();
  });
  it('impede publicar e mostra no resumo a data do ato incompleta', async () => {
    preencher();
    const campo = tela().querySelector('#retificacao-dataDoAto') as HTMLInputElement;
    Object.defineProperty(campo, 'validity', { value: { badInput: true } });
    campo.value = '';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await confirmar();
    expect(publicacao().ato.formulario.controls.ato.controls.dataDoAto.value.texto).toBe(
      '2027-01-15',
    );
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain(
      'Complete a data do ato.',
    );
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).not.toContain(
      'Informe a data do ato.',
    );
    http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  });
  it('acumula as faltas e destaca a confirmação sem mudanças de datas', async () => {
    registrarDataIncompleta(true);
    botao('Enviar retificação')?.click();
    await atualizar();
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain(
      'Complete a data e a hora.',
    );
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain('Informe o motivo');
    expect(tela().querySelector('#resumo-das-faltas')?.textContent).toContain('Envie o PDF');
    registrarDataIncompleta(false);
    preencher();
    botao('Enviar retificação')?.click();
    await responderAnalise(http);
    fixture.detectChanges();
    expect(tela().querySelector('dialog')?.textContent).toContain(
      'Nenhuma data muda nesta retificação',
    );
  });
  it('lista todas as faltas na ordem dos campos exibidos', () => {
    registrarDataIncompleta(true);
    expect(
      publicacao()
        .faltas()
        .map(({ campo, mensagem }) => ({ campo, mensagem })),
    ).toEqual([
      { campo: '/etapas/0/inicio', mensagem: 'Complete a data e a hora.' },
      { campo: 'motivo', mensagem: 'Informe o motivo da retificação.' },
      { campo: 'ato.tipoAtoCodigo', mensagem: 'Selecione o tipo do ato.' },
      { campo: 'ato.orgao', mensagem: 'Informe o órgão do ato de publicação.' },
      { campo: 'ato.serie', mensagem: 'Informe a série do ato de publicação.' },
      { campo: 'ato.ano', mensagem: 'Informe o ano do ato de publicação.' },
      { campo: 'ato.dataDoAto', mensagem: 'Informe a data do ato.' },
      { campo: 'ato.assinante', mensagem: 'Informe quem assina o ato.' },
      { campo: 'documentoEditalId', mensagem: 'Envie o PDF do edital de retificação.' },
    ]);
  });
  it('envia o corpo e ETag e mostra a nova versão em consulta', async () => {
    preencher();
    await confirmar();
    const requisicao = pedido();
    expect(requisicao.request.headers.get('If-Match')).toBe('"v3"');
    expect(requisicao.request.body).toEqual({
      configuracao: documentoDaVersao('Processo', 3),
      motivo: 'Correção das datas',
      periodoInscricaoInicio: '2027-01-15T13:00:00Z',
      periodoInscricaoFim: '2027-01-20T13:00:00Z',
      documentoEditalId: 'documento',
      ato: {
        tipoAtoCodigo: 'PORTARIA',
        orgao: 'Reitoria',
        serie: '1',
        ano: 2027,
        dataDoAto: '2027-01-15',
        assinante: 'Reitoria',
      },
    });
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    responderLeitura(http, PROCESSO_ID, {
      ...documentoDaVersao('Versão nova', 4),
      etapas: [{ chave: 'nova', nome: 'Etapa publicada' }],
    });
    await atualizar();
    await carregarEsquemasDoDocumento();
    await atualizar();
    expect(tela().textContent).toContain('versão 4');
    expect(tela().textContent).toContain('Etapa publicada');
    expect(tela().querySelector('sel-visualizacao-do-documento')?.textContent).toContain(
      'Versão nova',
    );
    expect(tela().querySelector('input, select, textarea, fieldset')).toBeNull();
    expect(publicacao().ato.formulario.controls.motivo.value).toBe('');
    expect(publicacao().edicao.base()?.versao).toBe(4);
    expect(tela().querySelector('[role="status"]')?.textContent).toContain(
      'Retificação enviada. A versão nova está publicada.',
    );
    expect(tela().textContent).toContain('Publicações');
    expect(botao('Enviar retificação')).toBeUndefined();
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });
  it('conserva o pedido e a chave na repetição', async () => {
    preencher();
    await confirmar();
    const primeira = pedido();
    const corpo = primeira.request.body;
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.error(new ProgressEvent('error'));
    await atualizar();
    expect(tela().textContent).toContain('Resposta não confirmada');
    botao('Repetir o envio')?.click();
    const segunda = pedido();
    expect(segunda.request.body).toEqual(corpo);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(chave);
    segunda.flush(null, { status: 204, statusText: 'No Content' });
    await atualizar();
    responderLeitura(http, PROCESSO_ID);
    await atualizar();
  });
  it('mostra as duas recusas no resumo e junto dos campos', async () => {
    preencher();
    await confirmar();
    pedido().flush(
      {
        type: 'about:blank',
        traceId: '',
        title: 'Confira os dados',
        code: 'uniplus.selecao.recusa',
        status: 422,
        errors: [
          { field: 'motivo', code: 'motivo_invalido', message: 'Motivo recusado' },
          { field: 'ato.orgao', code: 'orgao_invalido', message: 'Órgão recusado' },
          {
            code: 'uniplus.selecao.retificacao.ciclo_novo_nao_declarado',
            message: 'Declare o ciclo.',
          },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar();
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Motivo recusado');
    expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Órgão recusado');
    expect(
      [...tela().querySelectorAll('#resumo-da-falha button')].some((botao) =>
        botao.textContent?.includes('Conferir Novos ciclos de recurso'),
      ),
    ).toBe(true);
    expect(tela().querySelector('#retificacao-motivo-recusas')?.textContent).toContain(
      'Motivo recusado',
    );
    expect(tela().querySelector('#retificacao-orgao-recusas')?.textContent).toContain(
      'Órgão recusado',
    );
  });
  it('conserva o digitado em 412 e limpa ao trocar de processo', async () => {
    preencher();
    await confirmar();
    pedido().flush(
      { title: 'Versão mudou', code: 'versao', status: 412 },
      { status: 412, statusText: 'Precondition Failed' },
    );
    await atualizar();
    expect(publicacao().ato.formulario.controls.motivo.value).toBe('Correção das datas');
    expect(botao('Enviar retificação')?.disabled).toBe(true);
    const confirmacao = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    parametros.next(convertToParamMap({ id: OUTRO_PROCESSO_ID }));
    expect(confirmacao).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    await abrir(OUTRO_PROCESSO_ID);
    expect(publicacao().ato.formulario.controls.motivo.value).toBe('');
    expect(publicacao().arquivos.documentoEditalId()).toBeNull();
  });
});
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
    code: 'recusa',
    status: 422,
    errors,
  };
  pedido().flush(problema, respostaDeRecusa);
}

function concluirConsultasDasBancas(): void {
  http
    .match(() => true)
    .forEach((requisicao) =>
      requisicao.flush(null, { status: 503, statusText: 'Service Unavailable' }),
    );
}

describe('foco após recusa da publicação', () => {
  it('abre as bancas e foca a primeira recusa na ordem da resposta', async () => {
    document.body.appendChild(tela());
    prepararBancas();
    preencher();
    await confirmar();
    responderComRecusas(recusasDeBancas);
    await atualizar();
    const botaoDasBancas = tela().querySelector('[aria-controls="retificacao-bancas-conteudo"]');
    expect(botaoDasBancas?.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(tela().querySelector('[data-chave-da-banca="segunda"]'));
    concluirConsultasDasBancas();
    tela().remove();
  });
  it('mantém o foco no resumo quando não há recusa de banca', async () => {
    document.body.appendChild(tela());
    preencher();
    await confirmar();
    responderComRecusas([{ field: 'motivo', code: 'erro', message: 'Motivo recusado' }]);
    await atualizar();
    expect(document.activeElement).toBe(tela().querySelector('#resumo-da-falha'));
    tela().remove();
  });
});
