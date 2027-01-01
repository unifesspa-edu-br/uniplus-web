import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ok } from '../testes';
import { situacaoDoAnexo } from './enums-da-api.testing';
import {
  abrir,
  assentar,
  documento,
  escolherArquivo,
  leitura,
  notificacoes,
  reiniciarDuplas,
} from './perfil-detalhe.testing';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';

const AGUARDANDO = situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO);

const perfilA = () =>
  ok(perfilDoDetalhe({ versaoPendente: versaoPendente({ situacaoDoDocumento: AGUARDANDO }) }));
const perfilB = () =>
  ok(
    perfilDoDetalhe({
      id: 'p2',
      nome: 'Avaliador de recursos',
      versaoPendente: versaoPendente({ versaoId: 'v7', situacaoDoDocumento: AGUARDANDO }),
    }),
  );

type Pagina = Awaited<ReturnType<typeof abrir>>;

const anuncioDeEnvio = (host: HTMLElement): HTMLElement | null =>
  [...host.querySelectorAll<HTMLElement>('[role="status"]')].find((regiao) =>
    regiao.textContent?.includes('Enviando o documento…'),
  ) ?? null;

async function trocarParaB(pagina: Pagina): Promise<void> {
  leitura.mockReturnValue(of(perfilB()));
  pagina.fixture.componentRef.setInput('id', 'p2');
  await assentar(pagina.fixture);
  await assentar(pagina.fixture);
}

describe('PerfilDetalhePage: andamento do documento ao trocar de perfil', () => {
  beforeEach(reiniciarDuplas);

  it('sem troca, mostra e anuncia «Enviando o documento…» enquanto envia', async () => {
    documento.reenviar.mockReturnValue(new Promise(() => undefined));
    const pagina = await abrir(perfilA());

    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    const regiao = anuncioDeEnvio(pagina.host);
    expect(regiao?.getAttribute('role')).toBe('status');
    expect(regiao?.textContent).toContain('Enviando o documento…');
  });

  it('ao passar direto de A para B, B não mostra nem anuncia o andamento de A', async () => {
    let concluir: (valor: unknown) => void = () => undefined;
    documento.reenviar.mockReturnValue(new Promise((resolver) => (concluir = resolver)));
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');
    expect(anuncioDeEnvio(pagina.host)).not.toBeNull();

    await trocarParaB(pagina);

    expect(anuncioDeEnvio(pagina.host)).toBeNull();
    expect(pagina.host.querySelector('#cfg-documento-enviando')).toBeNull();
    expect(pagina.host.textContent).not.toContain('Enviando o documento…');
    expect(documento.reenviar).toHaveBeenCalledTimes(1);
    expect(documento.reenviar.mock.calls[0]?.[0]).toBe('p1');
    concluir({ ok: true });
    await assentar(pagina.fixture);
    expect(documento.reenviar).toHaveBeenCalledTimes(1);
    expect(notificacoes.success).not.toHaveBeenCalled();
  });

  it('o perfil novo mostra o próprio andamento depois de o envio anterior terminar', async () => {
    let concluirA: (valor: unknown) => void = () => undefined;
    const envioA = new Promise((resolver) => (concluirA = resolver));
    documento.reenviar
      .mockReturnValueOnce(envioA)
      .mockReturnValueOnce(new Promise(() => undefined));
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');
    await trocarParaB(pagina);
    concluirA({ ok: true });
    await assentar(pagina.fixture);
    await assentar(pagina.fixture);

    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    expect(anuncioDeEnvio(pagina.host)?.textContent).toContain('Enviando o documento…');
    expect(documento.reenviar.mock.calls[1]?.slice(0, 2)).toEqual([
      'p2',
      expect.objectContaining({ versaoId: 'v7' }),
    ]);
  });
});
