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

const recusa = (status: number, title: string) => ({
  type: 'about:blank',
  title,
  status,
  code: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
  traceId: 't',
});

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

    expect(transferir).toHaveBeenCalledOnce();
    expect(tela.texto()).toContain('Último envio: Confirmado');
    expect(tela.texto()).toContain(SUBSTITUI);
    expect(tela.botao(ABRIR)).toBeDefined();
  });

  it('mostra a recusa junto ao arquivo, leva o foco e permite tentar de novo', async () => {
    const tela = await abrirConferencia(comLista(listaCom()));
    transferencia();

    await enviarAteAConfirmacao(tela);
    await tela.responder(CONFIRMACAO, recusa(422, 'A lista mudou.'), { status: 422 });
    await tela.responder(DOCUMENTO, listaCom());

    const junto = tela.raiz().querySelector('sel-assinado-da-parte ui-recusa-do-campo');
    expect(junto?.textContent).toContain('A lista mudou.');
    expect(document.activeElement).toBe(campo(tela));
    await tela.clicar(ENVIAR);
    await tela.responder(ASSINADO, destino(), { status: 201 });
    await tela.responder(CONFIRMACAO, confirmado());
    await tela.responder(DOCUMENTO, assinada());
    expect(tela.texto()).not.toContain('A lista mudou.');
  });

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

  it('com o resultado já publicado, não oferece envio', async () => {
    const impedimentos = [
      {
        codigo: 'uniplus.selecao.ato_do_processo.produto_ja_publicado',
        mensagem: 'O resultado desta chamada já foi publicado.',
      },
    ];
    const tela = await abrirConferencia(comLista(assinada(), { impedimentos }));

    expect(campo(tela)).toBeNull();
    expect(tela.botao(ENVIAR)).toBeUndefined();
    expect(tela.texto()).toContain('Arquivos do resultado');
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

    await tela.responder(ASSINADO, recusa(422, 'A lista mudou.'), { status: 422 });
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
