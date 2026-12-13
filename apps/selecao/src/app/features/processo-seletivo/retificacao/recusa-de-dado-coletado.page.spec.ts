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
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let pagina: ReturnType<typeof iniciarPagina>;
let http: HttpTestingController;
const tela = () => pagina.nativeElement as HTMLElement;
const publicacao = () => pagina.debugElement.injector.get(PublicacaoDaRetificacao);
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;
const titulo = 'A retificação não retira da inscrição dado que ela já coleta';
const codigo = 'uniplus.selecao.retificacao.dado_ja_coletado_removido';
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
const formularios = [
  {
    codigo: 'FORMULARIO',
    faseChave: 'fase',
    titulo: 'Formulário fictício',
    itens: [
      { codigoDoDado: 'origem', rotulo: 'Pergunta retirada' },
      { codigoDoDado: 'outra', rotulo: 'Primeira pergunta' },
      { codigoDoDado: 'escola', rotulo: 'Segunda pergunta' },
    ],
  },
];
function prepararDocumento(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: { fases: [fase] },
    etapas: [etapa],
    formularios,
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
async function recusar(resposta: ProblemDetails): Promise<void> {
  [...tela().querySelectorAll('button')]
    .find((botao) => botao.textContent?.trim() === 'Enviar retificação')
    ?.click();
  pagina.detectChanges();
  http.expectOne(`${rota()}/analise`).flush(resposta, falha);
  await atualizar();
}
const mensagem =
  "O dado 'origem' já é coletado pelos formulários da inscrição do edital publicado: a retificação não o retira deles nem o passa de item para campo de grupo, ou de um grupo para outro.";
const endereco = `https://exemplo.org/erros/${codigo}`;

it.each([undefined, '/formularios'])('mostra a recusa geral com campo %s', async (campo) => {
  tela()
    .querySelector<HTMLButtonElement>(
      '[aria-label="Retirar pergunta Pergunta retirada do formulário Formulário fictício"]',
    )
    ?.click();
  pagina.detectChanges();
  const errors = [{ ...(campo ? { field: campo } : {}), code: codigo, message: mensagem }];
  await recusar({ type: endereco, title: titulo, traceId: '', status: 422, code: codigo, errors });
  const resumo = tela().querySelector('#resumo-da-falha');
  expect(resumo?.textContent).toContain(mensagem);
  expect(resumo?.textContent).toContain(codigo);
  expect(resumo?.querySelector(`a[href="${endereco}"]`)).not.toBeNull();
  const perguntas = tela().querySelectorAll('#retificacao-formularios li');
  expect(perguntas.length).toBe(2);
  perguntas.forEach((pergunta) => expect(pergunta.textContent).not.toContain(mensagem));
});
