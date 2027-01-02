import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CAMPOS,
  CAMPOS_DIVULGAVEIS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';
import { abrirConferencia, comLista } from './lista-da-chamada.testing';
import {
  PUBLICACOES,
  confirmarAPublicacao,
  formulario,
  pedirAPublicacao,
  preencherAPublicacao,
  prontaParaPublicar,
  publicado,
  responderALista,
  secaoDaPublicacao,
  tituloDoResultado,
} from './publicacao-da-conferencia.testing';

const NAO_RECEBEMOS = 'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';
const JA_PUBLICADO = 'O resultado desta chamada já foi publicado. Veja o ato abaixo.';

const recusa = (status: number, code: string, title: string, errors: object[] = []) => ({
  type: 'about:blank',
  title,
  status,
  code,
  traceId: 't',
  errors,
});

const anuncio = (tela: TelaDoResultado) =>
  secaoDaPublicacao(tela).querySelector('[role="status"]')?.textContent;

const formularioAberto = (tela: TelaDoResultado) =>
  formulario(tela)?.querySelector('dialog')?.open === true;

const botaoDeEnviar = (tela: TelaDoResultado) =>
  formulario(tela)?.querySelector<HTMLButtonElement>('button[type="submit"]');

const confirmacaoAberta = (tela: TelaDoResultado) =>
  formulario(tela)?.querySelector<HTMLDialogElement>('dialog.uni-dialog')?.open;

/** Envia o formulário; a confirmação relê a conferência e recebe a que o teste informa. */
async function enviarEReler(tela: TelaDoResultado, releitura: object): Promise<void> {
  botaoDeEnviar(tela)?.focus();
  botaoDeEnviar(tela)?.click();
  await tela.atualizar();
  await tela.responder(CONFERENCIA, releitura);
}

async function publicar(tela: TelaDoResultado): Promise<void> {
  await pedirAPublicacao(tela);
  await tela.responder(PUBLICACOES, { atoId: 'ato-1' }, { status: 201 });
}

describe('Publicar a partir da conferência da chamada', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(HttpTestingController).verify({ ignoreCancelled: true });
  });

  it('depois de publicar, tira o botão, relê, mostra o ato e mantém o foco no resultado', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());

    await publicar(tela);

    expect(tela.botao('Publicar resultado')).toBeUndefined();
    expect(formularioAberto(tela)).toBe(false);
    expect(document.activeElement).toBe(tituloDoResultado());
    expect(secaoDaPublicacao(tela).textContent).toContain(
      'Se o ato não aparecer aqui, use Conferir de novo.',
    );

    await tela.responder(CONFERENCIA, publicado());
    await responderALista(tela);

    expect(secaoDaPublicacao(tela).textContent).toContain('Resultado preliminar nº 07/2027');
    expect(document.activeElement).toBe(tituloDoResultado());
    expect(anuncio(tela)).toBe('');
    expect(tela.raiz().querySelector('input[type="file"]:not(#pub-principal)')).toBeNull();
  });

  it('recusado, relê a conferência e mantém o formulário com todas as recusas', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await pedirAPublicacao(tela);
    const errors = [
      { code: 'a', message: 'Faltam os arquivos assinados de 1 das 2 partes.' },
      { code: 'b', message: 'O documento não está pronto.' },
    ];

    await tela.responder(PUBLICACOES, recusa(422, 'uniplus.validation', 'Há erros', errors), {
      status: 422,
    });
    await tela.responder(CONFERENCIA, prontaParaPublicar());
    await responderALista(tela);

    const resumo = formulario(tela)?.querySelectorAll('.pub__resumo li') ?? [];
    expect([...resumo].map((item) => item.textContent?.trim())).toEqual(
      errors.map(({ message }) => message),
    );
    expect(formularioAberto(tela)).toBe(true);

    await confirmarAPublicacao(tela);
    await tela.responder(PUBLICACOES, { atoId: 'ato-1' }, { status: 201 });
    await tela.responder(CONFERENCIA, publicado());
    await responderALista(tela);
  });

  it('com a releitura já sem a lista, o formulário continua sendo o da chamada', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await pedirAPublicacao(tela);
    const codigo = 'uniplus.selecao.documento_do_resultado.documento_desatualizado';

    await tela.responder(PUBLICACOES, recusa(422, codigo, 'Lista desatualizada'), {
      status: 422,
    });
    await tela.responder(CONFERENCIA, comLista(null));

    expect(formularioAberto(tela)).toBe(true);
    expect(formulario(tela)?.textContent).toContain('Publicar Resultado preliminar da habilitação');
    expect(formulario(tela)?.querySelector('#pub-tipo')).toBeNull();
  });

  it('sem resposta, manda conferir, relê e, achando o ato, fecha o formulário', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await pedirAPublicacao(tela);

    tela.api.expectOne(PUBLICACOES).error(new ProgressEvent('error'), { status: 0 });
    await tela.atualizar();

    expect(formulario(tela)?.textContent).toContain(NAO_RECEBEMOS);
    await tela.responder(CONFERENCIA, publicado());
    await responderALista(tela);

    expect(formularioAberto(tela)).toBe(false);
    expect(anuncio(tela)).toBe(JA_PUBLICADO);
    expect(document.activeElement).toBe(tituloDoResultado());
  });

  it('publicado antes por outra pessoa, troca a recusa pelo ato, sem aviso de erro', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    const erro = vi.spyOn(TestBed.inject(NotificationService), 'error');
    await pedirAPublicacao(tela);
    const codigo = 'uniplus.selecao.ato_do_processo.produto_ja_publicado';

    await tela.responder(PUBLICACOES, recusa(422, codigo, 'Resultado já publicado'), {
      status: 422,
    });
    await tela.responder(CONFERENCIA, publicado());
    await responderALista(tela);

    expect(formularioAberto(tela)).toBe(false);
    expect(anuncio(tela)).toBe(JA_PUBLICADO);
    expect(erro).not.toHaveBeenCalled();
  });

  it('se a releitura da confirmação recusa, mostra os motivos no formulário e não publica', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await preencherAPublicacao(tela);
    const impedimentos = [
      { codigo: 'a', mensagem: 'O envio dos documentos ainda não terminou.' },
      { codigo: 'b', mensagem: 'Faltam 2 avaliações.' },
    ];
    const impedida = prontaParaPublicar({ podePublicar: false, impedimentos });

    await enviarEReler(tela, impedida);

    const resumo = formulario(tela)?.querySelectorAll('.pub__resumo li') ?? [];
    expect([...resumo].map((item) => item.textContent?.trim())).toEqual(
      impedimentos.map(({ mensagem }) => mensagem),
    );
    expect(confirmacaoAberta(tela)).toBe(false);
    expect(document.activeElement).toBe(botaoDeEnviar(tela));
    expect(tela.pedidos(PUBLICACOES)).toHaveLength(0);
    await tela.responder(CONFERENCIA, impedida);
    await responderALista(tela);
    expect(formularioAberto(tela)).toBe(true);
  });

  it('se a releitura da confirmação acha o ato, fecha o formulário e foca o resultado', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    await preencherAPublicacao(tela);

    await enviarEReler(tela, publicado());
    await tela.responder(CONFERENCIA, publicado());
    await responderALista(tela);

    expect(formularioAberto(tela)).toBe(false);
    expect(anuncio(tela)).toBe(JA_PUBLICADO);
    expect(document.activeElement).toBe(tituloDoResultado());
    expect(tela.pedidos(CONFERENCIA)).toHaveLength(0);
    expect(tela.pedidos(PUBLICACOES)).toHaveLength(0);
  });

  it('a resposta que chega depois de trocar de chamada não mexe na tela da outra', async () => {
    const tela = await abrirConferencia(prontaParaPublicar());
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await pedirAPublicacao(tela);
    const antigo = tela.api.expectOne(PUBLICACOES);
    const outra = CONFERENCIA.replace('chamada-1', 'chamada-2');

    await TestBed.inject(Router).navigateByUrl(
      ENDERECO_DA_CHAMADA.replace('chamada-1', 'chamada-2'),
    );
    await tela.atualizar();
    await tela.responder(outra, prontaParaPublicar({ chamadaId: 'chamada-2', chamadaNumero: 2 }));
    await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
    await tela.responder(`${outra}/pessoas`, []);
    antigo.flush({ atoId: 'ato-1' }, { status: 201, statusText: 'Created' });
    await tela.atualizar();

    expect(sucesso).not.toHaveBeenCalled();
    expect(tituloDoResultado()).toBeNull();
    expect(formulario(tela)).toBeNull();
    expect(tela.botao('Publicar resultado')).toBeDefined();
    expect(tela.pedidos(CONFERENCIA)).toHaveLength(0);
    expect(tela.pedidos(outra)).toHaveLength(0);
  });
});
