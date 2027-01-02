import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DOCUMENTOS,
  IMPEDIMENTOS,
  TelaDoResultado,
  comDocumento,
  documento,
} from './resultado-da-classificacao.page.testing';

const DOCUMENTO = `${DOCUMENTOS}/documento-1`;
const ASSINADO = `${DOCUMENTO}/arquivos/arquivo-1/assinado`;

const pronto = () => documento('PRONTO', 'Pronto');

const recusa = (status: number, codigo: string) => ({
  type: 'about:blank',
  title: 'Recusa do envio',
  status,
  code: `uniplus.selecao.documento_do_resultado.${codigo}`,
  traceId: 't',
});

function conferenciaDepois(atual: boolean, publicado: boolean) {
  const antes = comDocumento('PRONTO');
  const visto = antes.documento && { ...antes.documento, atual };
  const impedimentos = publicado ? null : antes.impedimentosDaPrimeiraPublicacao;
  return { ...antes, documento: visto, impedimentosDaPrimeiraPublicacao: impedimentos };
}

describe('ResultadoDaClassificacaoPage, recusa do envio do assinado', () => {
  let tela: TelaDoResultado;

  beforeEach(() => {
    vi.useFakeTimers();
    tela = new TelaDoResultado();
  });

  afterEach(() => {
    tela.fixture.nativeElement.remove();
    tela.controller.verify();
    vi.useRealTimers();
  });

  /** Abre com o documento pronto, escolhe o PDF e pede o envio, ainda sem resposta. */
  async function pedirEnvio() {
    await tela.abrir(comDocumento('PRONTO'));
    await tela.responder(DOCUMENTO, pronto());
    // O foco só se move em elemento que está no documento.
    document.body.appendChild(tela.host());
    const campo = tela.host().querySelector<HTMLInputElement>('input[type="file"]');
    const pdf = new File(['pdf'], 'assinado.pdf', { type: 'application/pdf' });
    Object.defineProperty(campo, 'files', { value: { item: () => pdf } });
    campo?.dispatchEvent(new Event('change'));
    await tela.estabilizar();
    await tela.clicar('Enviar assinado de anexo-i.pdf');
    campo?.focus();
    return tela.controller.expectOne(ASSINADO);
  }

  /** Responde a recusa e o que a tela relê por causa dela. */
  async function recusar(status: number, codigo: string, atual: boolean, publicado: boolean) {
    const envio = await pedirEnvio();
    envio.flush(recusa(status, codigo), {
      status,
      statusText: 'recusa',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.estabilizar();
    tela.controller.expectOne(DOCUMENTO).flush(pronto());
    await tela.responder(IMPEDIMENTOS, conferenciaDepois(atual, publicado));
    await relerODocumento();
    // O documento relido pela página faz os arquivos o relerem de novo, se continuam na tela.
    await relerODocumento();
  }

  async function relerODocumento(): Promise<void> {
    for (const pedido of tela.controller.match(DOCUMENTO)) pedido.flush(pronto());
    await tela.estabilizar();
  }

  it('por documento desatualizado, confere de novo e retira os arquivos', async () => {
    await recusar(422, 'documento_desatualizado', false, false);

    expect(tela.texto()).toContain('Os dados mudaram depois que o documento foi gerado');
    expect(tela.host().querySelector('sel-arquivos-para-assinar')).toBeNull();
    expect(tela.botao('Gerar de novo')).toBeDefined();
    expect(document.activeElement?.id).toBe('resultado-documento-titulo');
  });

  it('por resultado já publicado, confere de novo e não oferece mais envio', async () => {
    await recusar(409, 'resultado_ja_publicado', true, true);

    expect(tela.host().querySelector('input[type="file"]')).toBeNull();
    expect(tela.texto()).toContain('O resultado foi publicado.');
    expect(document.activeElement?.id).toBe('resultado-arquivos-titulo');
  });
});
