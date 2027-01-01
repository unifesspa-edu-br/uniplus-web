import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ok, recusa } from '../testes';
import { situacaoDoAnexo } from './enums-da-api.testing';
import {
  abrir,
  arquivoPdf,
  assentar,
  botao,
  documento,
  escolherArquivo,
  leitura,
  presente,
  reiniciarDuplas,
} from './perfil-detalhe.testing';
import { perfilDoDetalhe, versaoPendente } from './perfis.testing';

const situacaoDoDocumento = situacaoDoAnexo(SituacaoDoAnexoCodigo.AGUARDANDO_ENVIO);
const COM_A_MESMA_VERSAO = ok(
  perfilDoDetalhe({ versaoPendente: versaoPendente({ situacaoDoDocumento }) }),
);
const COM_OUTRA_VERSAO = ok(
  perfilDoDetalhe({
    versaoPendente: versaoPendente({ versaoId: 'v3', situacaoDoDocumento }),
  }),
);
const SEM_REDE = recusa('uniplus.client.network_error', 0);

/** Envia o PDF sem obter resposta; a releitura do perfil que vem depois recebe `releitura`. */
async function enviarSemResposta(releitura: unknown) {
  const pagina = await abrir(COM_A_MESMA_VERSAO);
  const arquivo = arquivoPdf();
  documento.reenviar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
  documento.reenviar.mockResolvedValue({ ok: true });
  leitura.mockReturnValue(of(releitura));
  await escolherArquivo(pagina.fixture, 'cfg-versao-pendente', arquivo);
  return { ...pagina, arquivo };
}

type Pagina = Awaited<ReturnType<typeof enviarSemResposta>>;

/** A pessoa pede a leitura de novo pelo aviso de falha, e a API responde. */
async function lerDeNovo({ fixture, host }: Pagina, resposta: unknown): Promise<void> {
  leitura.mockReturnValue(of(resposta));
  presente(botao(host, 'Tentar novamente')).click();
  await assentar(fixture);
}

describe('PerfilDetalhePage: envio do documento e releitura do perfil', () => {
  beforeEach(reiniciarDuplas);

  it('conserva o arquivo quando a releitura falha e repete o envio depois de ler a mesma versão', async () => {
    const pagina = await enviarSemResposta(SEM_REDE);
    expect(botao(pagina.host, 'Tentar de novo')).toBeUndefined();

    await lerDeNovo(pagina, COM_A_MESMA_VERSAO);
    presente(botao(pagina.host, 'Tentar de novo')).click();
    await assentar(pagina.fixture);

    expect(documento.reenviar).toHaveBeenCalledTimes(2);
    expect(documento.reenviar.mock.calls[1][2]).toBe(pagina.arquivo);
  });

  it('esquece o arquivo quando a leitura depois da falha traz outra versão', async () => {
    const pagina = await enviarSemResposta(SEM_REDE);

    await lerDeNovo(pagina, COM_OUTRA_VERSAO);

    expect(pagina.host.querySelector('cfg-versao-pendente ui-file-upload')).not.toBeNull();
    expect(pagina.host.textContent).not.toContain('Sem resposta.');
    expect(botao(pagina.host, 'Tentar de novo')).toBeUndefined();
  });

  it('esquece o arquivo quando a pessoa abre outro perfil', async () => {
    const pagina = await enviarSemResposta(COM_A_MESMA_VERSAO);
    presente(botao(pagina.host, 'Tentar de novo'));

    pagina.fixture.componentRef.setInput('id', 'p2');
    await assentar(pagina.fixture);

    expect(pagina.host.textContent).not.toContain('Sem resposta.');
    expect(botao(pagina.host, 'Tentar de novo')).toBeUndefined();
  });
});
