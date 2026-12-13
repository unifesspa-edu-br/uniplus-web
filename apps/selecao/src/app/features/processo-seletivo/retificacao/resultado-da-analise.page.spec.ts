import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;

async function atualizar(): Promise<void> {
  await tick();
  pagina.detectChanges();
  await tick();
  pagina.detectChanges();
}

beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  pagina = iniciarPagina();
  document.body.appendChild(tela());
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
  const publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.ato.formulario.patchValue({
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
  publicacao.arquivos.edital.arquivos.set([
    {
      id: 'edital',
      nome: 'Edital',
      nomeArquivo: 'edital.pdf',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: 'documento',
    },
  ]);
  pagina.detectChanges();
});
afterEach(() => {
  tela().remove();
  http.verify();
});

async function analisar(resposta: object): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  http.expectOne(`${rota()}/analise`).flush(resposta);
  await atualizar();
}

const respostaIndisponivel = {
  code: 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel',
  title: 'Conferência fictícia indisponível',
  detail: 'Detalhe fictício',
  status: 503,
};
const configuracaoDaFalha = {
  status: 503,
  statusText: 'Falha',
  headers: { 'Content-Type': 'application/problem+json' },
};

async function recusarConferencia(resposta: object = respostaIndisponivel): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  http.expectOne(`${rota()}/analise`).flush(resposta, configuracaoDaFalha);
  await atualizar();
}

const parteDoRecurso = {
  codigo: 'recurso',
  nome: 'Recurso',
  ponteiro: '/cronograma/fases/0/regraRecurso',
};

const fasesDaRecusa = [
  {
    chave: 'primeira',
    tipoFaseNome: 'Inscrição',
    tipoFaseCodigo: 'INSCRICAO',
    noMesmoMomentoDaAnterior: false,
  },
  {
    chave: 'segunda',
    tipoFaseNome: 'Habilitação',
    tipoFaseCodigo: 'HABILITACAO',
    noMesmoMomentoDaAnterior: false,
  },
];

function prepararFasesDaRecusa(): void {
  const publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { ...documento.cronograma, fases: fasesDaRecusa },
  }));
  pagina.detectChanges();
}

function recusasDosFormularios() {
  const codigo = 'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio';
  return {
    partesAlteradas: [],
    errors: [
      { field: '/cronograma/fases/1', code: codigo, message: 'Texto fictício' },
      { field: '/cronograma/fases/0', code: codigo, message: 'Texto fictício' },
    ],
  };
}

function conferirResumoDosFormularios(): void {
  const resumo = tela().querySelector('#resumo-da-falha');
  const links = [...(resumo?.querySelectorAll('a[href^="#retificacao-parte-"]') ?? [])];
  expect(links.map((link) => link.textContent?.trim())).toEqual([
    'Inscrição: Grave o formulário obrigatório desta fase nesta retificação.',
    'Habilitação: Grave o formulário obrigatório desta fase nesta retificação.',
  ]);
}

function conferirOrientacaoNasFases(): void {
  expect(tela().querySelector('#retificacao-parte-primeira')?.textContent).toContain(
    'Grave o formulário obrigatório desta fase nesta retificação.',
  );
  expect(tela().querySelector('#retificacao-parte-segunda')?.textContent).toContain(
    'Grave o formulário obrigatório desta fase nesta retificação.',
  );
}

describe('resultado da análise', () => {
  it.each([
    [412, 'precondicao_falhou'],
    [428, 'precondicao_requerida'],
    [400, 'precondicao_malformada'],
    [403, 'impedido_por_inscricao_no_processo'],
    [403, 'outra_recusa'],
    [404, 'nao_encontrado'],
    [422, 'transicao_invalida'],
    [503, 'geo_indisponivel'],
    [413, 'corpo_muito_grande'],
    [406, 'formato_nao_aceito'],
    [401, 'identidade_incompleta'],
  ])('não libera o envio após falha %s %s', async (status, codigo) => {
    [...tela().querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
      ?.click();
    pagina.detectChanges();
    http
      .expectOne(`${rota()}/analise`)
      .flush(
        { status, code: `uniplus.selecao.${codigo}`, title: 'Título fictício' },
        { status, statusText: 'Falha', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await atualizar();
    http.expectNone(rota());
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(false);
    if (status === 412) expect(tela().textContent).toContain('Carregar a versão atual');
  });
  it('mostra título e detalhe da API e permite repetir a conferência', async () => {
    await recusarConferencia();
    expect(tela().textContent).toContain('Conferência fictícia indisponível');
    expect(tela().textContent).toContain('Detalhe fictício');
    [...tela().querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === 'Conferir de novo')
      ?.click();
    http.expectNone(rota());
    http.expectOne(`${rota()}/analise`).flush({ partesAlteradas: [], errors: [] });
    await atualizar();
  });
  it('usa mensagem geral quando o 503 não traz título', async () => {
    await recusarConferencia({ code: respostaIndisponivel.code, status: 503 });
    expect(tela().textContent).toContain('Não foi possível conferir a retificação. Tente de novo.');
    expect(tela().textContent).toContain('Conferir de novo');
  });
  it('mostra recusas do 503 junto ao campo e bloqueia o envio', async () => {
    await recusarConferencia({
      ...respostaIndisponivel,
      errors: [{ field: 'motivo', code: 'ficticio', message: 'Motivo recusado' }],
    });
    expect(tela().querySelector('#retificacao-motivo')?.parentElement?.textContent).toContain(
      'Motivo recusado',
    );
    expect(tela().textContent).toContain('Conferência fictícia indisponível');
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(false);
    http.expectNone(rota());
  });
  it('oferece navegação para cada parte alterada', async () => {
    await analisar({
      partesAlteradas: [{ codigo: 'datas', nome: 'Cronograma', ponteiro: '/cronograma' }],
      errors: [],
    });
    const botoes = tela().querySelectorAll<HTMLButtonElement>(
      'sel-confirmacao-da-retificacao dialog button',
    );
    const botao = [...botoes].find((item) => item.textContent?.includes('Cronograma'));
    expect(botao).toBeDefined();
    botao?.click();
    pagina.detectChanges();
    await new Promise((resolver) => setTimeout(resolver));
    expect(document.activeElement?.id).toBe('retificacao-datas-titulo');
  });
  it('leva a alteração de recurso à seção de bancas', async () => {
    await analisar({ partesAlteradas: [parteDoRecurso], errors: [] });
    const botoes = tela().querySelectorAll<HTMLButtonElement>(
      'sel-confirmacao-da-retificacao dialog button',
    );
    const botao = [...botoes].find((item) => item.textContent?.trim() === 'Recurso');
    expect(botao).toBeDefined();
    botao?.click();
    pagina.detectChanges();
    await new Promise((resolver) => setTimeout(resolver));
    expect(document.activeElement?.id).toBe('retificacao-bancas-titulo');
  });
  it('mostra as duas dimensões da mesma parte', async () => {
    await analisar({
      partesAlteradas: [
        { codigo: 'fase', nome: 'Identificação da fase', ponteiro: '/fase/identificacao' },
        { codigo: 'fase', nome: 'Contagem de prazos da fase', ponteiro: '/fase/prazos' },
      ],
      errors: [],
    });
    const dialogo = tela().querySelector('sel-confirmacao-da-retificacao dialog');
    expect(dialogo?.textContent).toContain('Identificação da fase');
    expect(dialogo?.textContent).toContain('Contagem de prazos da fase');
  });
  it('mostra a orientação em cada fase e no resumo na ordem do cronograma', async () => {
    prepararFasesDaRecusa();
    await analisar(recusasDosFormularios());
    conferirResumoDosFormularios();
    conferirOrientacaoNasFases();
  });
  it('permite conferir novamente após falha de endereço sem enviar', async () => {
    [...tela().querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
      ?.click();
    pagina.detectChanges();
    http.expectOne(`${rota()}/analise`).flush(
      {
        code: 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel',
        title: 'Não foi possível conferir os municípios e endereços agora',
        detail: 'Tente de novo em alguns minutos.',
        status: 503,
      },
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await atualizar();
    expect(tela().textContent).toContain(
      'Não foi possível conferir os municípios e endereços agora',
    );
    const repetir = [...tela().querySelectorAll('button')].find(
      (botao) => botao.textContent?.trim() === 'Conferir de novo',
    );
    expect(repetir).toBeTruthy();
    repetir?.click();
    http.expectNone(rota());
    http.expectOne(`${rota()}/analise`).flush({ partesAlteradas: [], errors: [] });
    await atualizar();
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(false);
  });
  it('mostra as três recusas na ordem e foca a primeira', async () => {
    await analisar({
      partesAlteradas: [],
      errors: [
        { field: 'motivo', code: 'primeiro', message: 'Primeira recusa' },
        { field: 'ato.orgao', code: 'segundo', message: 'Segunda recusa' },
        { field: 'ato.serie', code: 'terceiro', message: 'Terceira recusa' },
      ],
    });
    const resumo = tela().querySelector('#resumo-da-falha')?.textContent ?? '';
    expect(resumo.indexOf('Primeira recusa')).toBeLessThan(resumo.indexOf('Segunda recusa'));
    expect(resumo.indexOf('Segunda recusa')).toBeLessThan(resumo.indexOf('Terceira recusa'));
    expect(document.activeElement?.id).toBe('retificacao-motivo');
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(false);
  });
  it('informa quando não há alteração', async () => {
    await analisar({ partesAlteradas: [], errors: [] });
    expect(tela().textContent).toContain('Não há alteração para enviar');
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(false);
  });
  it('mostra nomes sem ponteiros e o aviso na confirmação', async () => {
    await analisar({
      partesAlteradas: [
        { codigo: 'identificacao', nome: 'Identificação', ponteiro: '/identificacao' },
      ],
      errors: [],
    });
    expect(
      tela().querySelector<HTMLDialogElement>('sel-confirmacao-da-retificacao dialog')?.open,
    ).toBe(true);
    expect(tela().textContent).toContain('Identificação');
    expect(tela().textContent).not.toContain('/identificacao');
    expect(tela().textContent?.replace(/\s+/g, ' ')).toContain(
      'A conferência não cobre o edital, o número do ato, os anexos nem o motivo: o envio confere esses dados.',
    );
  });
});
