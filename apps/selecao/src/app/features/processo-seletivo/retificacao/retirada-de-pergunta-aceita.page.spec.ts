import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { PrecedenciasFaseApi, TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { retirarPergunta } from './perguntas-do-formulario';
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
let publicacao: PublicacaoDaRetificacao;
const documento = {
  ...documentoDaVersao('Processo'),
  cronograma: {
    fases: [{ chave: 'fase', tipoFaseCodigo: 'HABILITACAO', noMesmoMomentoDaAnterior: false }],
  },
  formularios: [
    {
      codigo: 'FORMULARIO',
      titulo: 'Habilitação',
      faseChave: 'fase',
      itens: [{ codigoDoDado: 'origem', rotulo: 'Como soube?' }],
    },
  ],
};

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
  const pagina = iniciarPagina();
  publicacao = pagina.debugElement.injector.get(PublicacaoDaRetificacao);
  responderLeitura(http, PROCESSO_ID, documento);
  await tick();
  pagina.detectChanges();
  http
    .match(() => true)
    .forEach((requisicao) => requisicao.flush(null, { status: 503, statusText: 'Indisponível' }));
  await tick();
});
afterEach(() => http.verify());

const edital = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};

function preparar(): void {
  publicacao.arquivos.somenteConsulta.set(false);
  publicacao.arquivos.edital.arquivos.set([edital]);
  publicacao.ato.formulario.controls.ato.controls.ano.setValue('2027');
  publicacao.edicao.aplicar((atual) => ({
    ...atual,
    formularios: (atual.formularios ?? []).map((formulario) =>
      retirarPergunta(formulario, 'itens/0'),
    ),
  }));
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

it('analisa e envia a retirada de pergunta de outra fase', async () => {
  preparar();
  const analisado = await analisar();
  expect(publicacao.analise.resultado()?.errors).toEqual([]);
  expect(analisado.formularios[0].itens).toEqual([]);
  const pedido = publicacao.pedido();
  if (!pedido) throw new Error('Pedido ausente');
  const envio = publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  expect(requisicao.request.body.configuracao.formularios[0].itens).toEqual([]);
  requisicao.flush(null, { status: 204, statusText: 'No Content' });
  await envio;
});
