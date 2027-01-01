import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { VersoesDoPerfilApi, type EnvioDoDocumentoDto } from '@uniplus/shared-data/autorizacao';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  campoPorRotulo,
  digitar,
} from '../../../shared/interacao-com-a-tela/interacao-com-a-tela.testing';
import { ok, recusa } from '../testes';
import { DocumentoDaVersaoService } from './documento-da-versao.service';
import { EscritaDoPerfil } from './escrita-do-perfil';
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
import { perfilDoDetalhe } from './perfis.testing';

const ENVIO = {
  perfilId: 'p1',
  versaoId: 'v2',
  documentoId: 'd2',
  urlDeEnvio: 'https://armazenamento.test/envio',
  tipoDeMidia: 'application/pdf',
  expiraEm: new Date(Date.now() + 86_400_000).toISOString(),
} as EnvioDoDocumentoDto;

const api = {
  propor: vi.fn(),
  cancelar: vi.fn(),
  confirmarDocumento: vi.fn(),
  novoDocumento: vi.fn(),
  reemitirEnvio: vi.fn(),
  lerDocumento: vi.fn(),
};
const armazenamento = { enviar: vi.fn() };

function prepararServicoReal(): void {
  reiniciarDuplas();
  armazenamento.enviar.mockReturnValue(
    of(new HttpResponse({ headers: new HttpHeaders({ ETag: '"abc"' }) })),
  );
  TestBed.overrideProvider(DocumentoDaVersaoService, {
    useFactory: () => new DocumentoDaVersaoService(),
  });
  TestBed.overrideProvider(VersoesDoPerfilApi, { useValue: api });
  TestBed.overrideProvider(SignedUploadClient, { useValue: armazenamento });
}

async function enviarSemConfirmar() {
  api.propor.mockReturnValue(of(ok(ENVIO)));
  const confirmacao = new Subject<unknown>();
  api.confirmarDocumento.mockReturnValue(confirmacao);
  const pagina = await abrir(ok(perfilDoDetalhe()));
  presente(botao(pagina.host, 'Propor nova versão')).click();
  await assentar(pagina.fixture);
  const formulario = presente(pagina.host.querySelector<HTMLElement>('cfg-perfil-formulario'));
  digitar(campoPorRotulo(formulario, 'Protocolo'), 'P-9/2026');
  await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario');
  const enviar = [...formulario.querySelectorAll<HTMLButtonElement>('button[type="submit"]')].find(
    (botaoDaProposta) => botaoDaProposta.textContent?.includes('Enviar proposta'),
  );
  presente(enviar).click();
  await assentar(pagina.fixture);
  expect(api.confirmarDocumento).toHaveBeenCalledTimes(1);
  return { pagina, confirmacao };
}

describe('PerfilDetalhePage: proposta ao sair da tela durante o envio do documento', () => {
  beforeEach(prepararServicoReal);

  it('a falha do servidor que chega depois da saída não avisa nem relê', async () => {
    const { pagina, confirmacao } = await enviarSemConfirmar();
    const escrita = pagina.fixture.debugElement.injector.get(EscritaDoPerfil);
    const leiturasAntes = leitura.mock.calls.length;

    pagina.fixture.destroy();
    confirmacao.next(recusa('uniplus.indisponivel', 503, 'Servidor indisponível'));
    confirmacao.complete();
    await new Promise((resolver) => setTimeout(resolver));
    await new Promise((resolver) => setTimeout(resolver));

    expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(leitura).toHaveBeenCalledTimes(leiturasAntes);
    expect(escrita.erroDaAcao()).toBeNull();
  });

  it('sem sair, a falha do servidor continua avisando e fechando o formulário', async () => {
    api.propor.mockReturnValue(of(ok(ENVIO)));
    api.confirmarDocumento.mockReturnValue(
      of(recusa('uniplus.indisponivel', 503, 'Servidor indisponível')),
    );
    const pagina = await abrir(ok(perfilDoDetalhe()));
    presente(botao(pagina.host, 'Propor nova versão')).click();
    await assentar(pagina.fixture);
    const formulario = presente(pagina.host.querySelector<HTMLElement>('cfg-perfil-formulario'));
    digitar(campoPorRotulo(formulario, 'Protocolo'), 'P-9/2026');
    await escolherArquivo(pagina.fixture, 'cfg-perfil-formulario');
    const enviar = [
      ...formulario.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ].find((botaoDaProposta) => botaoDaProposta.textContent?.includes('Enviar proposta'));
    presente(enviar).click();
    await assentar(pagina.fixture);
    await assentar(pagina.fixture);

    expect(notificacoes.errorFromProblem).toHaveBeenCalledOnce();
    expect(pagina.host.textContent).toContain('Servidor indisponível');
    expect(
      pagina.host.querySelector<HTMLDialogElement>('cfg-perfil-formulario dialog')?.open,
    ).not.toBe(true);
  });
});
