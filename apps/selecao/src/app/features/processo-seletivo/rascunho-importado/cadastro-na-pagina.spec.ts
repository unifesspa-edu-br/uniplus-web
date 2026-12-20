import { expect, it } from 'vitest';
import {
  aguardar,
  botao,
  confirmarNoDialogo,
  prepararPublicacao,
  rascunho,
  simularConfirmacao,
} from './apoio-da-tela-de-publicacao.testing';

it('mantém identificadores únicos durante outra ação', async () => {
  const tela = await prepararPublicacao();
  botao(tela, 'Cadastrar processo').click();
  tela.fixture.detectChanges();
  confirmarNoDialogo(tela, 'Cadastrar o processo?');
  tela.http.expectOne(`${rascunho}/cadastro`);
  tela.fixture.detectChanges();
  const ids = [...document.querySelectorAll('[id]')].map((elemento) => elemento.id);
  expect(ids).toContain('exclusao-outra-acao');
  expect(new Set(ids).size).toBe(ids.length);
});

it('avisa durante o cadastro e navega sem aviso depois da confirmação', async () => {
  const tela = await prepararPublicacao();
  const pergunta = simularConfirmacao(false);
  botao(tela, 'Cadastrar processo').click();
  tela.fixture.detectChanges();
  expect(tela.elemento.textContent).toContain('O ato da publicação que você preencheu');
  confirmarNoDialogo(tela, 'Cadastrar o processo?');
  tela.fixture.detectChanges();
  const pedido = tela.http.expectOne(`${rascunho}/cadastro`);
  await tela.router.navigateByUrl('/saida');
  expect(pergunta).toHaveBeenCalledWith(
    expect.stringContaining('cadastro deste processo importado ainda não foi confirmado'),
  );
  pergunta.mockClear();
  pedido.flush(
    { id: '01960000-0000-7000-0000-000000000515' },
    { status: 201, statusText: 'Criado' },
  );
  await aguardar();
  expect(pergunta).not.toHaveBeenCalled();
  expect(tela.router.url).toBe('/processo-seletivo/01960000-0000-7000-0000-000000000515');
});

it.each([
  [0, 'uniplus.client.network_error', true],
  [503, 'uniplus.concorrencia.espera_esgotada', false],
])('envia chave correta ao repetir após recusa %s', async (status, code, conserva) => {
  const tela = await prepararPublicacao();
  botao(tela, 'Cadastrar processo').click();
  tela.fixture.detectChanges();
  confirmarNoDialogo(tela, 'Cadastrar o processo?');
  const primeiro = tela.http.expectOne(`${rascunho}/cadastro`);
  if (status === 0) primeiro.error(new ProgressEvent('error'));
  else
    primeiro.flush(
      {
        type: 'about:blank',
        title: 'Espera esgotada',
        detail: 'Tente novamente',
        status,
        code,
        traceId: '',
      },
      { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
    );
  await aguardar();
  tela.fixture.detectChanges();
  botao(tela, 'Repetir o cadastro').click();
  const segundo = tela.http.expectOne(`${rascunho}/cadastro`);
  expect(segundo.request.headers.get('If-Match')).toBe('"7"');
  expect(
    segundo.request.headers.get('Idempotency-Key') ===
      primeiro.request.headers.get('Idempotency-Key'),
  ).toBe(conserva);
  segundo.flush(
    { type: 'about:blank', title: 'Recusado', status: 403, code: 'uniplus.recusado', traceId: '' },
    {
      status: 403,
      statusText: 'Recusado',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
  await aguardar();
});
