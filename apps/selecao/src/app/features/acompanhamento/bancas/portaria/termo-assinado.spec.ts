import { HttpHeaders, type HttpContext } from '@angular/common/http';
import {
  ENDERECO_DE_ENVIO_VENCIDO,
  apiFailure,
  apiOk,
  type ApiResult,
  type ProblemI18nService,
  type SignedUploadClient,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { EnvioDoTermoDto, LocalDaPortaria, PortariasApi } from '@uniplus/shared-data/selecao';
import { Observable, Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TermoAssinado } from './termo-assinado';
import { ENVIO_DO_TERMO, LOCAL_DA_PORTARIA, armazenamentoSimulado, pdf } from './portaria.testing';

const CABECALHOS = new HttpHeaders();
const ACEITO = apiOk(ENVIO_DO_TERMO, 201, CABECALHOS);
const SEM_RESPOSTA = apiFailure(
  {
    type: 'about:blank',
    title: 'Sem resposta',
    status: 0,
    code: 'uniplus.client.network_error',
    traceId: 't',
  },
  0,
  CABECALHOS,
);
const RECUSADO = apiFailure(
  {
    type: 'about:blank',
    title: 'Recusado',
    status: 422,
    code: 'uniplus.selecao.portaria.termo_invalido',
    traceId: 't',
  },
  422,
  CABECALHOS,
);
const ENTREGUE = { id: ENVIO_DO_TERMO.termoId, eTag: '"abc"' };
const VERDADEIRO = () => true;

type RespostaDoRegistro = ApiResult<EnvioDoTermoDto> | Observable<ApiResult<EnvioDoTermoDto>>;

function montar(respostas: readonly RespostaDoRegistro[] = [ACEITO]) {
  const chaves: Array<string | null> = [];
  const iniciarTermo = vi.fn(
    (_portaria: LocalDaPortaria, _tamanho: number, contexto: HttpContext) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN) as string | null);
      const resposta = respostas[Math.min(chaves.length - 1, respostas.length - 1)];
      return resposta instanceof Observable ? resposta : of(resposta);
    },
  );
  const armazenamento = armazenamentoSimulado();
  const problemas = { semResposta: () => ({ title: 'Sem resposta do servidor' }) };
  const termo = new TermoAssinado({
    api: { iniciarTermo } as unknown as PortariasApi,
    armazenamento: armazenamento as unknown as SignedUploadClient,
    problemas: problemas as unknown as ProblemI18nService,
  });
  return { termo, iniciarTermo, armazenamento, chaves };
}

function outroArquivo(): File {
  return new File(['%PDF outro'], 'outro.pdf', { type: 'application/pdf' });
}

describe('TermoAssinado', () => {
  it('sem resposta e depois aceite: mesma chave e um só arquivo enviado', async () => {
    const { termo, armazenamento, chaves } = montar([SEM_RESPOSTA, ACEITO]);
    termo.escolher(pdf());

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toBeUndefined();
    expect(termo.recusa()?.incerta).toBe(true);

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toEqual(ENTREGUE);
    expect(chaves).toHaveLength(2);
    expect(chaves[0]).toBe(chaves[1]);
    expect(armazenamento.enviar).toHaveBeenCalledOnce();
  });

  it('recusa clara e nova tentativa: chaves diferentes', async () => {
    const { termo, chaves } = montar([RECUSADO, ACEITO]);
    termo.escolher(pdf());

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toBeUndefined();
    expect(termo.recusa()?.incerta).toBe(false);

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toEqual(ENTREGUE);
    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
  });

  it('trocar o arquivo depois da falta de resposta: chave diferente', async () => {
    const { termo, chaves } = montar([SEM_RESPOSTA, ACEITO]);
    termo.escolher(pdf());
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    termo.escolher(outroArquivo());
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
  });

  it('outra portaria depois da falta de resposta: chave diferente', async () => {
    const { termo, chaves } = montar([SEM_RESPOSTA, ACEITO]);
    termo.escolher(pdf());
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    await termo.obter({ ...LOCAL_DA_PORTARIA, portariaId: 'outra-portaria' }, VERDADEIRO);

    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
  });

  it('a janela limpa depois da falta de resposta: chave diferente', async () => {
    const { termo, chaves } = montar([SEM_RESPOSTA, ACEITO]);
    const arquivo = pdf();
    termo.escolher(arquivo);
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    termo.limpar();
    termo.escolher(arquivo);
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
  });

  it('depois do aceite, novo envio do mesmo arquivo: chave diferente', async () => {
    const { termo, chaves } = montar([ACEITO, ACEITO]);
    const arquivo = pdf();
    termo.escolher(arquivo);
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    termo.escolher(arquivo);
    await termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
  });

  it('falha do armazenamento mantém a mensagem de hoje', async () => {
    const { termo, armazenamento } = montar([ACEITO]);
    armazenamento.enviar.mockReturnValueOnce(throwError(() => ({ status: 403 })));
    termo.escolher(pdf());

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toBeUndefined();

    expect(termo.falhaDoArquivo()).toBe(ENDERECO_DE_ENVIO_VENCIDO);
    expect(termo.recusa()).toBeNull();
  });

  it('resposta do registro depois de trocar o arquivo não muda a tela nem envia o PDF', async () => {
    const pendente = new Subject<ApiResult<EnvioDoTermoDto>>();
    const { termo, armazenamento } = montar([pendente]);
    termo.escolher(pdf());
    const envio = termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    termo.escolher(outroArquivo());
    pendente.next(ACEITO);
    pendente.complete();

    await expect(envio).resolves.toBeUndefined();
    expect(termo.arquivo()?.name).toBe('outro.pdf');
    expect(termo.enviado()).toBeNull();
    expect(termo.recusa()).toBeNull();
    expect(termo.falhaDoArquivo()).toBe('');
    expect(armazenamento.enviar).not.toHaveBeenCalled();
  });

  it('resposta do registro depois de limpar a janela não muda a tela nem envia o PDF', async () => {
    const pendente = new Subject<ApiResult<EnvioDoTermoDto>>();
    const { termo, armazenamento } = montar([pendente]);
    termo.escolher(pdf());
    const envio = termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO);

    termo.limpar();
    pendente.next(ACEITO);
    pendente.complete();

    await expect(envio).resolves.toBeUndefined();
    expect(termo.arquivo()).toBeNull();
    expect(termo.enviado()).toBeNull();
    expect(termo.recusa()).toBeNull();
    expect(termo.falhaDoArquivo()).toBe('');
    expect(armazenamento.enviar).not.toHaveBeenCalled();
  });

  it('endereço vencido mostra a falha e a tentativa seguinte registra de novo com outra chave', async () => {
    const { termo, armazenamento, chaves } = montar([ACEITO, ACEITO]);
    armazenamento.enviar.mockReturnValueOnce(throwError(() => ({ status: 403 })));
    termo.escolher(pdf());

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toBeUndefined();
    expect(termo.falhaDoArquivo()).toBe(ENDERECO_DE_ENVIO_VENCIDO);

    await expect(termo.obter(LOCAL_DA_PORTARIA, VERDADEIRO)).resolves.toEqual(ENTREGUE);
    expect(chaves).toHaveLength(2);
    expect(chaves[0]).not.toBe(chaves[1]);
    expect(termo.falhaDoArquivo()).toBe('');
    expect(armazenamento.enviar).toHaveBeenCalledTimes(2);
  });
});
