import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  SituacaoDoDocumentoDoResultadoCodigo,
  StatusArquivoEnviadoCodigo,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CAMPOS,
  CAMPOS_DIVULGAVEIS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';
import {
  ARQUIVO_DA_LISTA,
  DOCUMENTO,
  DOCUMENTOS,
  abrirConferencia,
  areaDaConferencia,
  comLista,
  lista,
  tituloDaLista,
} from './lista-da-chamada.testing';

const { PRONTO, SUBSTITUIDO } = SituacaoDoDocumentoDoResultadoCodigo;
const ASSINADO = `${DOCUMENTO}/arquivos/${ARQUIVO_DA_LISTA.id}/assinado`;
const CONFIRMACAO = `${ASSINADO}/envio-1/confirmacao`;
const ENVIAR = `Enviar assinado de ${ARQUIVO_DA_LISTA.nome}`;
const ABRIR = `Abrir assinado de ${ARQUIVO_DA_LISTA.nome}`;
const SUBSTITUI = 'Um novo envio o substitui depois de confirmado.';

const destino = () => ({
  id: 'envio-1',
  urlUpload: 'https://arquivos.exemplo/envio',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2099-01-01T00:00:00Z',
});

const envio = (codigo: StatusArquivoEnviadoCodigo, rotulo: string) => ({
  id: 'envio-1',
  situacao: { codigo, rotulo },
  motivoDaRecusa: null,
  mensagem: null,
  criadoEm: '2027-02-06T12:00:00Z',
  confirmadoEm: null,
});
const confirmado = () => envio(StatusArquivoEnviadoCodigo.CONFIRMADO, 'Confirmado');

function listaCom(
  parte: object = {},
  extra: Partial<DocumentoDoResultadoDto> = {},
): DocumentoDoResultadoDto {
  return lista(PRONTO, { arquivos: [{ ...ARQUIVO_DA_LISTA, ...parte }], ...extra });
}

const assinada = (extra: Partial<DocumentoDoResultadoDto> = {}) =>
  listaCom(
    {
      assinado: confirmado(),
      assinadoConfirmado: { id: 'envio-1', confirmadoEm: '2027-02-06T12:05:00Z' },
    },
    extra,
  );

const recusa = (status: number, title: string, code = 'uniplus.concorrencia.conflito') => ({
  type: 'about:blank',
  title,
  status,
  code,
  traceId: 't',
});
const DO_DOCUMENTO = 'uniplus.selecao.documento_do_resultado';
const velha = () =>
  recusa(422, 'Documento do resultado desatualizado', `${DO_DOCUMENTO}.documento_desatualizado`);
const publicada = () =>
  recusa(409, 'Resultado já publicado', `${DO_DOCUMENTO}.resultado_ja_publicado`);
const HOUVE_MUDANCA = 'Houve mudança nas avaliações depois do fechamento.';
const PUBLICADO = 'O resultado foi publicado. Não é mais possível enviar o PDF assinado.';
const JA_PUBLICADO = [
  {
    codigo: 'uniplus.selecao.ato_do_processo.produto_ja_publicado',
    mensagem: 'O resultado desta chamada já foi publicado.',
  },
];
const tituloDosArquivos = () => document.getElementById('resultado-arquivos-titulo');

const campo = (tela: TelaDoResultado) =>
  tela.raiz().querySelector<HTMLInputElement>('input[type="file"]');

function transferencia() {
  const resposta = new HttpResponse({ headers: new HttpHeaders({ ETag: '"etag"' }) });
  return vi.spyOn(TestBed.inject(SignedUploadClient), 'enviar').mockReturnValue(of(resposta));
}

async function escolherEEnviar(tela: TelaDoResultado): Promise<void> {
  const alvo = campo(tela);
  if (!alvo) throw new Error('Sem o campo do arquivo assinado.');
  const pdf = new File(['pdf'], 'assinado.pdf', { type: 'application/pdf' });
  Object.defineProperty(alvo, 'files', { value: { item: () => pdf }, configurable: true });
  alvo.dispatchEvent(new Event('change'));
  await tela.atualizar();
  await tela.clicar(ENVIAR);
}

/** O que a tela relê depois de uma recusa que vale para a lista inteira. */
async function relerDepoisDaRecusa(tela: TelaDoResultado): Promise<void> {
  await tela.responder(CONFERENCIA, comLista(listaCom()));
  for (const pedido of tela.pedidos(DOCUMENTO)) pedido.flush(listaCom());
  await tela.atualizar();
}

/** O assinado novo muda o que impede publicar: a tela relê a conferência, e a lista com ela. */
async function relerAConferencia(tela: TelaDoResultado): Promise<void> {
  await tela.responder(CONFERENCIA, comLista(assinada()));
  await tela.responder(DOCUMENTO, assinada());
}

/** Leva o envio até a confirmação, ainda sem resposta. */
async function enviarAteAConfirmacao(tela: TelaDoResultado): Promise<void> {
  await escolherEEnviar(tela);
  await tela.responder(ASSINADO, destino(), { status: 201 });
}

describe('Lista da chamada: enviar o PDF assinado', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it('envia no endereço da chamada, confirma e diz qual arquivo está em uso', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    const transferir = transferencia();

    await enviarAteAConfirmacao(tela);
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, assinada());
    await relerAConferencia(tela);

    expect(transferir).toHaveBeenCalledOnce();
    expect(tela.texto()).toContain('Último envio: Confirmado');
    expect(tela.texto()).toContain(SUBSTITUI);
    expect(tela.botao(ABRIR)).toBeDefined();
  });

  it('confirmado o assinado e relida a conferência, o foco continua no botão de envio', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    const enviar = tela.botao(ENVIAR);
    enviar?.focus();

    await enviarAteAConfirmacao(tela);
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, assinada());
    await relerAConferencia(tela);

    expect(enviar).toBeDefined();
    expect(document.activeElement).toBe(enviar);
  });

  it('mostra a recusa junto ao arquivo, leva o foco e permite tentar de novo', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();

    await enviarAteAConfirmacao(tela);
    await tela.responder(CONFIRMACAO, recusa(409, 'O processo mudou.'), { status: 409 });
    await tela.responder(DOCUMENTO, listaCom());

    const junto = tela.raiz().querySelector('sel-assinado-da-parte ui-recusa-do-campo');
    expect(junto?.textContent).toContain('O processo mudou.');
    expect(document.activeElement).toBe(campo(tela));
    await tela.clicar(ENVIAR);
    await tela.responder(ASSINADO, destino(), { status: 201 });
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, assinada());
    await relerAConferencia(tela);
    expect(tela.texto()).not.toContain('O processo mudou.');
  });

  it('com a lista recusada como desatualizada, retira os arquivos até fechar outra', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    await escolherEEnviar(tela);
    campo(tela)?.focus();

    await tela.responder(ASSINADO, velha(), { status: 422 });
    await relerDepoisDaRecusa(tela);

    expect(tela.texto()).toContain(HOUVE_MUDANCA);
    expect(campo(tela)).toBeNull();
    expect(tela.botao(`Baixar ${ARQUIVO_DA_LISTA.nome}`)).toBeUndefined();
    expect(document.activeElement).toBe(tituloDaLista());

    const nova = () => listaCom({}, { id: 'lista-2' });
    await tela.clicar('Fechar a lista de novo');
    await tela.responder(DOCUMENTOS, nova(), { status: 202 });
    await tela.responder(CONFERENCIA, comLista(nova()));
    await tela.responder(`${DOCUMENTOS}/lista-2`, nova());

    expect(tela.texto()).not.toContain(HOUVE_MUDANCA);
    await escolherEEnviar(tela);
    const doNovo = tela.api.expectOne(ASSINADO.replace('lista-1', 'lista-2'));
    expect(doNovo.request.method).toBe('POST');
  });

  it('a recusa tardia não tira o foco de um controle da seção que continua na tela', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    await escolherEEnviar(tela);
    const secao = tela.raiz().querySelector('sel-lista-da-chamada');
    const queFica = secao?.appendChild(document.createElement('button'));
    queFica?.focus();

    await tela.responder(ASSINADO, velha(), { status: 422 });
    await relerDepoisDaRecusa(tela);

    expect(campo(tela)).toBeNull();
    expect(document.activeElement).toBe(queFica);
  });

  it('a recusa por lista desatualizada na confirmação também retira o envio', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    await enviarAteAConfirmacao(tela);

    await tela.responder(CONFIRMACAO, velha(), { status: 422 });
    await relerDepoisDaRecusa(tela);

    expect(tela.texto()).toContain(HOUVE_MUDANCA);
    expect(campo(tela)).toBeNull();
  });

  it('recusado porque o resultado já saiu, não oferece mais envio e avisa', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    await escolherEEnviar(tela);
    campo(tela)?.focus();

    await tela.responder(ASSINADO, publicada(), { status: 409 });
    await relerDepoisDaRecusa(tela);

    expect(campo(tela)).toBeNull();
    expect(tela.texto()).toContain(PUBLICADO);
    expect(document.activeElement).toBe(tituloDosArquivos());
  });

  for (const [onde, focar, destinoDoFoco] of [
    ['no envio, leva o foco ao título', (tela: TelaDoResultado) => campo(tela), tituloDosArquivos],
    ['fora dos arquivos, não o move', () => tituloDaLista(), tituloDaLista],
  ] as const) {
    it(`publicado por outra pessoa com o foco ${onde}`, async () => {
      const tela = await abrirConferencia(comLista(listaCom()));
      focar(tela)?.focus();

      await tela.clicar('Conferir de novo');
      await tela.responder(CONFERENCIA, comLista(listaCom(), { impedimentos: JA_PUBLICADO }));
      await tela.responder(DOCUMENTO, listaCom());
      await tela.responder(PESSOAS, []);

      expect(tela.texto().split(PUBLICADO)).toHaveLength(2);
      expect(document.activeElement).toBe(destinoDoFoco());
    });
  }

  it('abre o assinado pelo endereço que a API dá na hora', async () => {
    const baixar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => void 0);
    const tela = await abrirConferencia(comLista(assinada()));

    await tela.clicar(ABRIR);
    await tela.responder(`${ASSINADO}/envio-1/acesso`, {
      url: 'https://arquivos.exemplo/assinado.pdf',
      expiraEm: '2027-02-06T12:20:00Z',
    });

    expect(baixar).toHaveBeenCalledOnce();
  });

  it('a conta que não abre os arquivos vê a situação e envia, sem abrir o assinado', async () => {
    const semAbrir = assinada({ contaPodeAbrirArquivos: false });
    const tela = await abrirConferencia(comLista(semAbrir, { contaPodeAbrirArquivos: false }));
    await tela.responder(DOCUMENTO, semAbrir);
    transferencia();

    await enviarAteAConfirmacao(tela);
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, semAbrir);

    expect(tela.texto()).toContain('Último envio: Confirmado');
    expect(tela.texto()).toContain(SUBSTITUI);
    expect(tela.botao(ABRIR)).toBeUndefined();
  });

  it('com o resultado já publicado, não oferece envio nem anuncia mudança', async () => {
    const tela = await abrirConferencia(comLista(assinada(), { impedimentos: JA_PUBLICADO }));

    expect(campo(tela)).toBeNull();
    expect(tela.botao(ENVIAR)).toBeUndefined();
    expect(tela.texto()).toContain('Arquivos do resultado');
    expect(tela.texto()).not.toContain(PUBLICADO);
  });

  it('a releitura da mesma chamada mantém o envio em andamento, o arquivo e o foco', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    const transferir = transferencia();
    await escolherEEnviar(tela);
    const inicio = tela.api.expectOne(ASSINADO);
    const escolhido = campo(tela);
    escolhido?.focus();

    await tela.clicar('Conferir de novo');
    await tela.responder(CONFERENCIA, comLista(listaCom()));
    await tela.responder(DOCUMENTO, listaCom());
    await tela.responder(PESSOAS, []);

    expect(campo(tela)).toBe(escolhido);
    expect(document.activeElement).toBe(escolhido);
    expect(tela.texto()).toContain('Iniciando envio');
    inicio.flush(destino());
    await tela.atualizar();
    expect(transferir).toHaveBeenCalledOnce();
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, assinada());
    await relerAConferencia(tela);
  });

  for (const [status, aviso] of [
    [403, 'Você não tem acesso a esta consulta'],
    [404, 'Resultado não encontrado ou sem permissão nesta fase'],
  ] as const) {
    it(`com ${status} ao reler os arquivos depois do envio, retira tudo`, async () => {
      const tela = await abrirConferencia(comLista(listaCom()));
      transferencia();
      await enviarAteAConfirmacao(tela);
      campo(tela)?.focus();

      await tela.responder(CONFIRMACAO, confirmado());
      await tela.responder(DOCUMENTO, recusa(status, 'Recusa'), { status });

      expect(tela.texto()).toContain(aviso);
      expect(tela.raiz().querySelector('sel-lista-da-chamada')).toBeNull();
      expect(document.activeElement).toBe(areaDaConferencia(tela));
    });
  }

  it('quando outra lista substitui a que recebia o envio, avisa e leva o foco ao título', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();
    await escolherEEnviar(tela);

    await tela.responder(ASSINADO, recusa(409, 'O processo mudou.'), { status: 409 });
    await tela.responder(DOCUMENTO, lista(SUBSTITUIDO));

    expect(tela.texto()).toContain('Há uma lista mais recente.');
    expect(campo(tela)).toBeNull();
    expect(document.activeElement).toBe(tituloDaLista());
  });

  it('ao trocar de chamada, o envio anterior não aparece nem a resposta atrasada age', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    const transferir = transferencia();
    await escolherEEnviar(tela);
    const antigo = tela.api.expectOne(ASSINADO);
    const outra = CONFERENCIA.replace('chamada-1', 'chamada-2');
    const endereco = ENDERECO_DA_CHAMADA.replace('chamada-1', 'chamada-2');

    await TestBed.inject(Router).navigateByUrl(endereco);
    await tela.atualizar();
    await tela.responder(outra, comLista(listaCom(), { chamadaId: 'chamada-2' }));
    await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
    await tela.responder(`${outra}/pessoas`, []);
    antigo.flush(destino());
    await tela.atualizar();

    expect(transferir).not.toHaveBeenCalled();
    expect(tela.texto()).not.toContain('Iniciando envio');
    expect(tela.texto()).toContain('Último envio: Ainda não enviado');
  });
});
