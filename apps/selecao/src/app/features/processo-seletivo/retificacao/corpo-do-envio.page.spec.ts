import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  PapelDaPublicacaoPrevistaCodigo,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { TiposDeFaseApi, PrecedenciasFaseApi } from '@uniplus/shared-data/configuracao';
import { TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { grupoDoAnexo } from './formulario-dos-anexos';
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
  id: PROCESSO_ID,
  cronograma: {
    fases: [
      {
        id: 'id-fase',
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        noMesmoMomentoDaAnterior: false,
      },
      {
        id: 'outra-fase',
        chave: 'outra',
        tipoFaseCodigo: 'INSCRICAO',
        noMesmoMomentoDaAnterior: false,
      },
    ],
  },
  etapas: [
    { id: 'etapa-1', chave: 'primeira', nome: 'Avaliação', faseChave: 'fase' },
    {
      id: 'etapa-2',
      chave: 'segunda',
      nome: 'Avaliação',
      faseChave: 'outra',
      itensDeAvaliacao: [{ id: 'item', chave: 'item' }],
      bancas: [{ id: 'banca', chave: 'banca', tipoBancaCodigo: 'BANCA' }],
    },
  ],
  formularios: [{ codigo: 'FORMULARIO', faseChave: 'outra', etapaProdutoraChave: 'segunda' }],
  documentosExigidos: {
    exigencias: [
      {
        id: 'exigencia',
        chave: 'documento',
        obrigatorio: true,
        faseChave: 'outra',
        etapaChave: 'segunda',
        formularioCodigo: 'FORMULARIO',
      },
    ],
  },
  classificacao: {
    criteriosDeDesempate: [{ regra: { codigo: 'NOTA' }, parametros: { etapaChave: 'segunda' } }],
  },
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

function prepararEdital(): void {
  publicacao.arquivos.somenteConsulta.set(false);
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
  publicacao.ato.formulario.controls.ato.controls.ano.setValue('2027');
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

it('saneia o documento enviado e o documento analisado', async () => {
  prepararEdital();
  const configuracaoAnalisada = await analisar();
  const pedido = publicacao.pedido();
  if (!pedido) throw new Error('Pedido ausente');
  const envio = publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  const configuracaoEnviada = requisicao.request.body.configuracao;
  requisicao.flush(null, { status: 204, statusText: 'No Content' });
  await envio;
  expect(configuracaoEnviada).toEqual(configuracaoAnalisada);
  expect(configuracaoEnviada.cronograma.fases[0]).not.toHaveProperty('id');
});

it('inclui o identificador declarado na análise e no envio', async () => {
  prepararEdital();
  publicacao.edicao.aplicar((atual) => ({
    ...atual,
    identificacao: { ...atual.identificacao, identificadorLegivel: 'medicina-2027' },
  }));
  const analisado = await analisar();
  const enviado = await enviar();
  expect(analisado.identificacao.identificadorLegivel).toBe('medicina-2027');
  expect(enviado.configuracao.identificacao.identificadorLegivel).toBe('medicina-2027');
});

async function enviar() {
  const pedido = publicacao.pedido();
  if (!pedido) throw new Error('Pedido ausente');
  const envio = publicacao.envio.enviar(PROCESSO_ID, pedido, '"v3"');
  const requisicao = http.expectOne(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  requisicao.flush(null, { status: 204, statusText: 'No Content' });
  await envio;
  return requisicao.request.body;
}

const ciclo = {
  faseChave: 'outra',
  etapaChave: 'segunda',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
  rotulo: 'Resultado',
};
const cicloEsperado = {
  faseChave: 'outra',
  etapaChave: 'segunda',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
};
const etapasEsperadas = [
  { chave: 'primeira', nome: 'Avaliação', faseChave: 'fase' },
  {
    chave: 'segunda',
    nome: 'Avaliação',
    faseChave: 'outra',
    itensDeAvaliacao: [{ chave: 'item' }],
    bancas: [{ chave: 'banca', tipoBancaCodigo: 'BANCA' }],
  },
];
const exigenciaEsperada = {
  chave: 'documento',
  obrigatorio: true,
  faseChave: 'outra',
  etapaChave: 'segunda',
  formularioCodigo: 'FORMULARIO',
};

it('preserva chaves e referências ao editar e enviar a versão', async () => {
  prepararEdital();
  publicacao.edicao.aplicar((atual) => ({ ...atual, identificacao: { nome: 'Editado' } }));
  publicacao.ciclos.receber([ciclo]);
  publicacao.ciclos.marcar(ciclo, true);
  const corpo = await enviar();
  expect(corpo.ciclosNovos).toEqual([cicloEsperado]);
  expect(corpo.configuracao.id).toBe(PROCESSO_ID);
  expect(corpo.configuracao.etapas).toEqual(etapasEsperadas);
  expect(corpo.configuracao.formularios).toEqual(documento.formularios);
  expect(corpo.configuracao.classificacao).toEqual(documento.classificacao);
  expect(corpo.configuracao.documentosExigidos.exigencias[0]).toEqual(exigenciaEsperada);
  expect(documento.etapas[0].id).toBe('etapa-1');
});

const herdado = {
  chave: 'antigo',
  documentoAPublicarId: 'antigo',
  nome: 'Antigo',
  arquivo: 'antigo.pdf',
  formato: 'PDF',
};
const novo = {
  id: 'novo',
  nome: 'Novo',
  nomeArquivo: 'novo.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'novo',
};
const mantido = { ...herdado, chave: 'mantido', documentoAPublicarId: 'mantido', nome: 'Mantido' };

function prepararAnexos(acao: string): void {
  const arquivos = publicacao.arquivos;
  arquivos.formulario.controls.herdados.push(grupoDoAnexo(herdado));
  if (acao === 'retirar') arquivos.formulario.controls.herdados.push(grupoDoAnexo(mantido));
  if (acao !== 'intocado') arquivos.formulario.controls.escolha.setValue('alterar');
  if (['trocar', 'retirar', 'retirar todos'].includes(acao)) arquivos.retirarHerdado('antigo');
  if (['trocar', 'incluir'].includes(acao)) arquivos.novos.arquivos.set([novo]);
}

it.each(['intocado', 'trocar', 'incluir', 'retirar', 'retirar todos'])(
  'envia anexos: %s',
  async (acao) => {
    prepararEdital();
    prepararAnexos(acao);
    const corpo = await enviar();
    const esperados = acao === 'incluir' ? [{ documentoId: 'antigo', nome: 'Antigo' }] : [];
    if (acao === 'retirar') esperados.push({ documentoId: 'mantido', nome: 'Mantido' });
    if (['trocar', 'incluir'].includes(acao)) esperados.push({ documentoId: 'novo', nome: 'Novo' });
    expect(corpo.documentoEditalId).toBe('documento');
    if (acao === 'intocado') expect(corpo).not.toHaveProperty('anexos');
    else expect(corpo.anexos).toEqual(esperados);
  },
);
