import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SituacaoDoAnexoCodigo } from '@uniplus/shared-data/autorizacao';
import { ok } from '../testes';
import { situacaoDoAnexo } from './enums-da-api.testing';
import { PerfilDetalhePage } from './perfil-detalhe.page';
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

async function trocar(pagina: Pagina, id: string, resposta: unknown): Promise<void> {
  leitura.mockReturnValue(of(resposta));
  pagina.fixture.componentRef.setInput('id', id);
  await assentar(pagina.fixture);
  await assentar(pagina.fixture);
}

async function abrirNovaPagina(id: string): Promise<Pagina> {
  const fixture = TestBed.createComponent(PerfilDetalhePage);
  fixture.componentRef.setInput('id', id);
  await assentar(fixture);
  await assentar(fixture);
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

describe('PerfilDetalhePage: volta ao perfil de origem durante o envio', () => {
  beforeEach(reiniciarDuplas);

  it('ao voltar para o dono antes de concluir, o sucesso aparece nele e relê o perfil', async () => {
    let concluir: (valor: unknown) => void = () => undefined;
    documento.reenviar.mockReturnValue(new Promise((resolver) => (concluir = resolver)));
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    await trocar(pagina, 'p2', perfilB());
    await trocar(pagina, 'p1', perfilA());
    const leiturasAntes = leitura.mock.calls.length;

    concluir({ ok: true });
    await assentar(pagina.fixture);
    await assentar(pagina.fixture);

    expect(notificacoes.success).toHaveBeenCalledWith(
      'Documento enviado',
      'Ele segue para verificação.',
    );
    expect(leitura.mock.calls.length).toBeGreaterThan(leiturasAntes);
  });

  it('ao voltar para o dono antes de concluir, a falha aparece nele e relê o perfil', async () => {
    let concluir: (valor: unknown) => void = () => undefined;
    documento.reenviar.mockReturnValue(new Promise((resolver) => (concluir = resolver)));
    const pagina = await abrir(perfilA());
    await escolherArquivo(pagina.fixture, 'cfg-versao-pendente');

    await trocar(pagina, 'p2', perfilB());
    await trocar(pagina, 'p1', perfilA());
    const leiturasAntes = leitura.mock.calls.length;

    concluir({ ok: false, mensagem: 'Falha ao enviar o arquivo.' });
    await assentar(pagina.fixture);
    await assentar(pagina.fixture);

    expect(pagina.host.textContent).toContain('Falha ao enviar o arquivo.');
    expect(leitura.mock.calls.length).toBeGreaterThan(leiturasAntes);
  });

  it('ao sair pela lista e voltar, a tela refeita não recebe o resultado da tela anterior', async () => {
    let concluir: (valor: unknown) => void = () => undefined;
    documento.reenviar.mockReturnValue(new Promise((resolver) => (concluir = resolver)));
    const paginaA = await abrir(perfilA());
    await escolherArquivo(paginaA.fixture, 'cfg-versao-pendente');

    paginaA.fixture.destroy();
    leitura.mockReturnValue(of(perfilA()));
    const paginaRefeita = await abrirNovaPagina('p1');
    const leiturasAntes = leitura.mock.calls.length;

    concluir({ ok: true });
    await assentar(paginaRefeita.fixture);
    await assentar(paginaRefeita.fixture);

    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(leitura).toHaveBeenCalledTimes(leiturasAntes);
    expect(paginaRefeita.host.textContent).toContain('Falta o documento instituidor');
  });
});
