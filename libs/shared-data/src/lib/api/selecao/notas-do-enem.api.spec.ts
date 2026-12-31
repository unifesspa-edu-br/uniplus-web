import { HttpEventType, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiFailure,
  isApiOk,
  VENDOR_MIME_TOKEN,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';

import {
  inscricoesAindaSemLinhaRequest,
  NotasDoEnemApi,
  type GeracaoDeEnvioDto,
  type ImportacaoDeNotasDto,
} from './notas-do-enem.api';
import { SELECAO_BASE_PATH } from './tokens';
import { SituacaoDaConsultaAoInepDto } from './schema';
import type { EdicaoDoEnemDto } from './notas-do-enem.api';

const BASE = 'http://localhost:5000';
const ESCOPO = `${BASE}/api/selecao/processos-seletivos/p-1/etapas/e-1/edicoes-do-enem/2025`;
const LEIAUTE = { leiauteCodigo: 'RETORNO_INEP', leiauteVersao: '1' };
const PARTE = { envioId: '01960000-0000-7000-0000-000000000600', numeroDaParte: 2 };
const ENVIO: GeracaoDeEnvioDto = {
  id: PARTE.envioId,
  edicao: '2025',
  leiauteCodigo: 'ENVIO_CPF',
  leiauteVersao: '1',
  geradoPor: 'usuario-opaco',
  geradoPorNome: null,
  geradoEm: '2026-10-26T12:00:00Z',
  totalDeCpfs: 3,
  totalDePartes: 1,
  partesRecebidas: 0,
  partes: [{ numero: 1, totalDeCpfs: 3, recebimentos: [] }],
};
const RECEBIMENTO = {
  id: 'r-1',
  envioId: 'envio-1',
  numeroDaParte: 1,
  registrado: true,
  doUltimoEnvio: true,
};

describe('NotasDoEnemApi', () => {
  let api: NotasDoEnemApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(NotasDoEnemApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  describe('listarEdicoes', () => {
    const rota = `${BASE}/api/selecao/processos-seletivos/p-1/etapas/e-1/edicoes-do-enem`;
    const edicao: EdicaoDoEnemDto = {
      edicao: '2025',
      totalDeInscricoes: 3,
      encerramentoDasInscricoes: null,
      situacao: SituacaoDaConsultaAoInepDto.POR_FAZER,
      ultimoEnvio: null,
      partesRecebidas: 0,
      totalDeOcorrencias: 0,
      conflitosPendentes: 0,
    };

    it('pede a rota com o tipo de mídia das edições', async () => {
      const resultado = firstValueFrom(api.listarEdicoes('p-1', 'e-1'));
      const pedido = controller.expectOne(rota);
      expect(pedido.request.method).toBe('GET');
      expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept('edicao-do-enem', 1));
      pedido.flush([]);
      await resultado;
    });

    it('devolve a lista recebida', async () => {
      const promessa = firstValueFrom(api.listarEdicoes('p-1', 'e-1'));
      controller.expectOne(rota).flush([edicao]);
      const resultado = await promessa;
      expect(isApiOk(resultado) && resultado.data).toEqual([edicao]);
    });

    it('preserva a recusa 404', async () => {
      const promessa = firstValueFrom(api.listarEdicoes('p-1', 'e-1'));
      controller.expectOne(rota).flush(
        { title: 'Não encontrado', status: 404 },
        {
          status: 404,
          statusText: 'Not Found',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
      const resultado = await promessa;
      expect(isApiFailure(resultado) && resultado.status).toBe(404);
    });
  });

  it('pede o catálogo pelo tipo, com o vendor MIME do leiaute', async () => {
    const promessa = firstValueFrom(api.listarLeiautes('RETORNO'));

    const req = controller.expectOne(
      (r) => r.url === `${BASE}/api/selecao/leiautes-de-arquivo-do-inep`,
    );
    expect(req.request.params.get('tipo')).toBe('RETORNO');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('leiaute-de-arquivo-do-inep', 1),
    );
    req.flush([]);

    expect(isApiOk(await promessa)).toBe(true);
  });

  describe('gerarEnvio', () => {
    const escopo = { processoId: 'p-1', etapaId: 'e-1', edicao: '2025' };

    it('envia o leiaute com a chave e o tipo do envio, e entrega o envio gerado', async () => {
      const chave = withIdempotencyKey('chave-do-envio');
      const promessa = firstValueFrom(api.gerarEnvio(escopo, LEIAUTE, chave));

      const req = controller.expectOne(`${ESCOPO}/envios-ao-inep`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(LEIAUTE);
      expect(req.request.headers.get('Idempotency-Key')).toBe('chave-do-envio');
      expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('envio-ao-inep', 1));
      req.flush(ENVIO, { status: 201, statusText: 'Created' });

      const resultado = await promessa;
      expect(isApiOk(resultado) && resultado.status).toBe(201);
      expect(isApiOk(resultado) && resultado.data).toEqual(ENVIO);
    });

    it('preserva o código da recusa problem+json', async () => {
      const promessa = firstValueFrom(api.gerarEnvio(escopo, LEIAUTE, withIdempotencyKey('c-1')));

      controller.expectOne(`${ESCOPO}/envios-ao-inep`).flush(
        {
          type: 'https://uniplus.unifesspa.edu.br/erros/edicao_sem_inscritos',
          title: 'Edição sem inscritos',
          status: 422,
          code: 'uniplus.selecao.notas_do_enem.edicao_sem_inscritos',
          traceId: 't-1',
        },
        {
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );

      const resultado = await promessa;
      expect(isApiFailure(resultado) && resultado.problem.code).toBe(
        'uniplus.selecao.notas_do_enem.edicao_sem_inscritos',
      );
    });
  });

  describe('conflitos', () => {
    const escopo = { processoId: 'p-1', etapaId: 'e-1', edicao: '2025' };
    const alvo = { ocorrenciaId: 'o/1', ofertaCursoId: 'c 1' };
    const corpo = { numeroDaLinha: 1, justificativa: 'Justificativa' };
    const rota = `${ESCOPO}/conflitos/o%2F1/cursos/c%201/decisoes`;

    it('lista os conflitos na rota e mídia próprias', async () => {
      const resultado = firstValueFrom(api.listarConflitos(escopo));
      const pedido = controller.expectOne(`${ESCOPO}/conflitos`);
      expect(pedido.request.method).toBe('GET');
      expect(pedido.request.headers.get('Accept')).toBe(
        buildVendorMimeAccept('conflito-do-retorno-do-inep', 1),
      );
      pedido.flush([]);
      expect(isApiOk(await resultado)).toBe(true);
    });

    it.each(['rota', 'mídia', 'chave', 'corpo', 'permissão'])(
      'envia a decisão: %s',
      async (regra) => {
        const resultado = firstValueFrom(
          api.decidirConflito(escopo, alvo, corpo, withIdempotencyKey('chave')),
        );
        const pedido = controller.expectOne(rota);
        if (regra === 'rota') expect(pedido.request.method).toBe('POST');
        if (regra === 'mídia')
          expect(pedido.request.headers.get('Accept')).toBe(
            buildVendorMimeAccept('decisao-do-conflito-do-retorno-do-inep', 1),
          );
        if (regra === 'chave') expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
        if (regra === 'corpo') expect(pedido.request.body).toEqual(corpo);
        if (regra === 'permissão')
          expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
        pedido.flush({});
        await resultado;
      },
    );
  });

  describe('baixarParteDoEnvio', () => {
    const escopo = { processoId: 'p-1', etapaId: 'e-1', edicao: '2025' };
    const rotaDaParte = `${ESCOPO}/envios-ao-inep/${PARTE.envioId}/partes/2/arquivo`;

    it('entrega o texto da parte como ApiOk apesar do resultado montado pelo interceptor', async () => {
      const promessa = firstValueFrom(api.baixarParteDoEnvio(escopo, PARTE.envioId, 2));

      const req = controller.expectOne(rotaDaParte);
      expect(req.request.method).toBe('GET');
      expect(req.request.responseType).toBe('text');
      req.flush('11111111111\n22222222222\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });

      const resultado = await promessa;
      expect(isApiOk(resultado) && resultado.data).toBe('11111111111\n22222222222\n');
    });

    it('preserva o código da recusa problem+json', async () => {
      const promessa = firstValueFrom(api.baixarParteDoEnvio(escopo, PARTE.envioId, 2));

      controller.expectOne(rotaDaParte).flush(
        JSON.stringify({
          type: 'https://uniplus.unifesspa.edu.br/erros/parte_do_envio_nao_encontrada',
          title: 'Parte não encontrada',
          status: 404,
          code: 'uniplus.selecao.notas_do_enem.parte_do_envio_nao_encontrada',
          traceId: 't-2',
        }),
        {
          status: 404,
          statusText: 'Not Found',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );

      const resultado = await promessa;
      expect(isApiFailure(resultado) && resultado.problem.code).toBe(
        'uniplus.selecao.notas_do_enem.parte_do_envio_nao_encontrada',
      );
    });
  });

  describe('importarNotas', () => {
    it('informa o avanço do arquivo e entrega só o resultado a quem chamou', async () => {
      const arquivo = new File(['x'], 'retorno.txt', { type: 'text/plain' });
      const entregues: unknown[] = [];
      api
        .importarNotas('p-1', 'e-1', '2025', { arquivo, leiaute: LEIAUTE, parte: PARTE })
        .subscribe((resultado) => entregues.push(resultado));

      const req = controller.expectOne(`${ESCOPO}/lotes-de-notas`);
      expect(req.request.reportProgress).toBe(true);
      req.event({ type: HttpEventType.UploadProgress, loaded: 4, total: 8 });
      expect(entregues).toEqual([]);
      req.flush({}, { status: 201, statusText: 'Created' });

      expect(entregues).toEqual([expect.objectContaining({ ok: true, status: 201 })]);
    });

    it('envia o formulário multipart com o arquivo, o leiaute e a parte do envio', async () => {
      const arquivo = new File(['x'], 'retorno.txt', { type: 'text/plain' });
      const promessa = firstValueFrom(
        api.importarNotas('p-1', 'e-1', '2025', { arquivo, leiaute: LEIAUTE, parte: PARTE }),
      );

      const req = controller.expectOne(`${ESCOPO}/lotes-de-notas`);
      const corpo = req.request.body as FormData;
      expect(corpo).toBeInstanceOf(FormData);
      expect((corpo.get('arquivo') as File).name).toBe('retorno.txt');
      expect(corpo.get('leiauteCodigo')).toBe('RETORNO_INEP');
      expect(corpo.get('leiauteVersao')).toBe('1');
      expect(corpo.get('envioId')).toBe(PARTE.envioId);
      expect(corpo.get('numeroDaParte')).toBe('2');
      expect(req.request.headers.has('Content-Type')).toBe(false);
      expect(req.request.headers.get('Accept')).toBe(
        buildVendorMimeAccept('lote-de-notas-do-enem', 1),
      );
      req.flush({ id: 'l-1', totalDeInscritosAtualizados: 3, recebimento: RECEBIMENTO });
      await promessa;
    });

    it('devolve a nova importação com status 201', async () => {
      const arquivo = new File(['x'], 'retorno.txt');
      const promessa = firstValueFrom(
        api.importarNotas('p-1', 'e-1', '2025', { arquivo, leiaute: LEIAUTE, parte: PARTE }),
      );
      const importacao: ImportacaoDeNotasDto = {
        id: 'l-1',
        totalDeInscritosAtualizados: 3,
        recebimento: RECEBIMENTO,
      };
      controller.expectOne(`${ESCOPO}/lotes-de-notas`).flush(importacao, {
        status: 201,
        statusText: 'Created',
      });

      const resultado = await promessa;
      expect(isApiOk(resultado) && resultado.status).toBe(201);
      expect(isApiOk(resultado) && resultado.data).toEqual(importacao);
    });

    it('devolve a importação já realizada com status 200', async () => {
      const arquivo = new File(['x'], 'retorno.txt');
      const promessa = firstValueFrom(
        api.importarNotas('p-1', 'e-1', '2025', { arquivo, leiaute: LEIAUTE, parte: PARTE }),
      );
      const importacao: ImportacaoDeNotasDto = {
        id: 'l-1',
        totalDeInscritosAtualizados: 3,
        recebimento: RECEBIMENTO,
      };
      controller.expectOne(`${ESCOPO}/lotes-de-notas`).flush(importacao);

      const resultado = await promessa;
      expect(isApiOk(resultado) && resultado.status).toBe(200);
      expect(isApiOk(resultado) && resultado.data).toEqual(importacao);
    });
  });

  it('codifica o escopo na rota do lote', async () => {
    const promessa = firstValueFrom(api.obterLote('p-1', 'e-1', '2025', 'l 1'));

    controller.expectOne(`${ESCOPO}/lotes-de-notas/l%201`).flush({});
    await promessa;
  });
});

describe('inscricoesAindaSemLinhaRequest', () => {
  const escopo = { processoId: 'p 1', etapaId: 'e/1', edicao: '2025 1' };

  it('pede a primeira página com limite, total e tipo próprio', () => {
    const pedido = inscricoesAindaSemLinhaRequest(BASE, escopo, { limit: 50 });

    expect(pedido.url).toBe(
      `${BASE}/api/selecao/processos-seletivos/p%201/etapas/e%2F1/edicoes-do-enem/2025%201/inscricoes-ainda-sem-linha`,
    );
    expect(String(pedido.params)).toBe('limit=50&include_total=true');
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'inscricao-ainda-sem-linha-do-enem',
      version: 1,
    });
  });

  it('segue o cursor com direção, sem limite nem pedido de total', () => {
    const pedido = inscricoesAindaSemLinhaRequest(BASE, escopo, {
      cursor: 'abc',
      direction: 'prev',
      limit: 50,
    });

    expect(String(pedido.params)).toBe('cursor=abc&direction=prev');
  });
});
