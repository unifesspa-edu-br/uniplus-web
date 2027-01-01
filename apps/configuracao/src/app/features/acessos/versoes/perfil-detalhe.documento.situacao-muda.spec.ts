import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  SituacaoDoAnexoCodigo,
  VersoesDoPerfilApi,
  type EnvioDoDocumentoDto,
} from '@uniplus/shared-data/autorizacao';
import { ok, recusa } from '../testes';
import { DocumentoDaVersaoService } from './documento-da-versao.service';
import { situacaoDoAnexo } from './enums-da-api.testing';
import {
  abrir,
  assentar,
  botao,
  escolherArquivo,
  leitura,
  notificacoes,
  presente,
  reiniciarDuplas,
} from './perfil-detalhe.testing';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';

const ENVIO = {
  perfilId: 'p1',
  versaoId: 'v2',
  documentoId: 'd2',
  urlDeEnvio: 'https://armazenamento.test/envio',
  tipoDeMidia: 'application/pdf',
  expiraEm: new Date(Date.now() + 86_400_000).toISOString(),
} as EnvioDoDocumentoDto;

const api = { novoDocumento: vi.fn(), reemitirEnvio: vi.fn(), confirmarDocumento: vi.fn() };
const armazenamento = { enviar: vi.fn() };

const perfilCom = (situacao: SituacaoDoAnexoCodigo) =>
  ok(
    perfilDoDetalhe({
      versaoPendente: versaoPendente({ situacaoDoDocumento: situacaoDoAnexo(situacao) }),
    }),
  );

const chave = (chamada: unknown[]) =>
  (chamada.at(-1) as { get(token: typeof IDEMPOTENCY_KEY_TOKEN): string | null }).get(
    IDEMPOTENCY_KEY_TOKEN,
  );

function prepararOEnvio(): void {
  reiniciarDuplas();
  api.novoDocumento.mockReturnValue(of(recusa('uniplus.client.network_error', 0)));
  api.reemitirEnvio.mockReturnValue(of(ok(ENVIO)));
  api.confirmarDocumento.mockReturnValue(of(ok({})));
  const armazenado = { status: 200, headers: new HttpHeaders({ ETag: '"abc"' }) };
  armazenamento.enviar.mockReturnValue(of(new HttpResponse(armazenado)));
  // O serviço de documento é o real: o que se confere é o pedido que chega à API.
  TestBed.overrideProvider(DocumentoDaVersaoService, {
    useFactory: () => new DocumentoDaVersaoService(),
  });
  TestBed.overrideProvider(VersoesDoPerfilApi, { useValue: api });
  TestBed.overrideProvider(SignedUploadClient, { useValue: armazenamento });
}

describe('PerfilDetalhePage: situação do documento que muda depois da releitura', () => {
  beforeEach(prepararOEnvio);

  it('documento recusado, registro sem resposta e releitura em aguardando envio: a nova tentativa reemite o envio sob a mesma chave', async () => {
    const { fixture, host } = await abrir(perfilCom(SituacaoDoAnexoCodigo.RECUSADO));
    leitura.mockReturnValue(of(perfilCom(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO)));
    await escolherArquivo(fixture, 'cfg-versao-pendente');

    presente(botao(host, 'Tentar de novo')).click();
    await assentar(fixture);

    expect(api.novoDocumento).toHaveBeenCalledTimes(1);
    expect(api.reemitirEnvio).toHaveBeenCalledTimes(1);
    expect(api.confirmarDocumento).toHaveBeenCalledTimes(1);
    expect(chave(api.reemitirEnvio.mock.calls[0])).toBe(chave(api.novoDocumento.mock.calls[0]));
    expect(notificacoes.success).toHaveBeenCalledWith(
      'Documento enviado',
      'Ele segue para verificação.',
    );
  });
});
