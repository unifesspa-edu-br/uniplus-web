import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ARQUIVO, CadastroNaTela, URL_DO_CADASTRO, cadastroAberto, item } from './cadastro.testing';
import { LeituraDoCadastro } from './leitura-do-cadastro';

const URL_DO_ACESSO = `${URL_DO_CADASTRO}/arquivos/q1/acesso?forma=PARA_VER`;
const URL_PARA_BAIXAR = `${URL_DO_CADASTRO}/arquivos/q1/acesso?forma=PARA_BAIXAR`;
const NOME = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const BAIXAR = 'Baixar Arquivo 1 de Comprovante de renda (abre em nova aba)';
const ENDERECO = 'https://armazenamento.invalid/q1';

function abaFalsa() {
  return { opener: window, location: { href: '' }, close: vi.fn() };
}

describe('abertura dos arquivos do cadastro', () => {
  let tela: CadastroNaTela;
  let aba: ReturnType<typeof abaFalsa>;

  beforeEach(async () => {
    aba = abaFalsa();
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    tela = await new CadastroNaTela().abrir();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const entregar = () =>
    tela.http.expectOne(URL_DO_ACESSO).flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });

  it('mostra o rótulo, o formato e o tamanho', () => {
    const documento = tela.documento('Comprovante de renda').textContent?.replace(/\s+/g, ' ');

    expect(documento).toContain('Arquivo 1 (PDF, 470');
  });

  it('pede um endereço novo a cada abertura e não o deixa na tela', async () => {
    await tela.clicar(NOME);
    entregar();
    await tela.assentar();
    expect(aba.location.href).toBe(ENDERECO);
    expect(aba.opener).toBeNull();
    expect(tela.elemento.innerHTML).not.toContain(ENDERECO);

    await tela.clicar(NOME);
    entregar();
    await tela.assentar();
  });

  it('«Baixar» pede o arquivo para baixar, também em aba nova, e um pedido por vez', async () => {
    await tela.clicar(BAIXAR);

    expect(tela.botao(NOME).getAttribute('aria-disabled')).toBe('true');
    expect(tela.botao(BAIXAR).getAttribute('aria-busy')).toBe('true');
    expect(tela.motivoDo(tela.botao(BAIXAR))).toBe(
      'Aguarde: o download deste arquivo está sendo preparado.',
    );
    tela.botao(NOME).click();
    tela.http.expectOne(URL_PARA_BAIXAR).flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();

    expect(window.open).toHaveBeenCalledOnce();
    expect(aba.location.href).toBe(ENDERECO);
  });

  it('o «Tentar de novo» repete o que se pediu e devolve o foco ao botão dele', async () => {
    await tela.clicar(BAIXAR);
    await tela.recusar(tela.http.expectOne(URL_PARA_BAIXAR), 503, {
      code: 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar',
    });

    await tela.clicar('Tentar de novo');

    expect(document.activeElement).toBe(tela.botao(BAIXAR));
    tela.http.expectOne(URL_PARA_BAIXAR).flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();
  });

  it('o formato que o navegador não mostra só oferece baixar', async () => {
    tela.desmontar();
    const outro = { ...ARQUIVO, formato: { codigo: 'DOCX', rotulo: 'DOCX' } };
    TestBed.resetTestingModule();
    tela = new CadastroNaTela();
    await tela.abrirComCorpo({ ...cadastroAberto(), itens: [{ ...item(), arquivos: [outro] }] });

    expect(() => tela.botao(NOME)).toThrow();
    expect(tela.botao(BAIXAR)).toBeTruthy();
  });

  it('enquanto abre, o botão fica indisponível com o motivo e não repete o pedido', async () => {
    await tela.clicar(NOME);

    const botao = tela.botao(NOME);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe('Aguarde: este arquivo está sendo aberto.');
    botao.click();
    entregar();
    await tela.assentar();
  });

  it('o arquivo que não está disponível é dito junto dele, e o cadastro fica', async () => {
    await tela.clicar(NOME);

    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 404, {
      code: 'uniplus.selecao.documento_da_inscricao.arquivo_nao_encontrado',
    });

    expect(tela.documento('Comprovante de renda').textContent).toContain('Arquivo não disponível');
    expect(tela.texto()).not.toContain('Tentar de novo');
    expect(aba.close).toHaveBeenCalled();
  });

  const SAIU = 'Este cadastro saiu da tela';
  const INDISPONIVEL = 'Este cadastro não está disponível para você.';
  const INSCRITO = 'Você tem inscrição neste processo';
  const TERMINOU = 'Seu acesso a este cadastro terminou';

  it.each([
    [404, 'uniplus.selecao.avaliacao.nao_encontrada', SAIU, INDISPONIVEL],
    [404, 'uniplus.recurso.nao_encontrado', SAIU, INDISPONIVEL],
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo', TERMINOU, INSCRITO],
  ])('na recusa %s %s os dados do cadastro saem da tela', async (status, code, titulo, texto) => {
    await tela.clicar(NOME);

    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), status, { code });

    expect(tela.texto()).toContain(titulo);
    expect(tela.texto()).toContain(texto);
    expect(tela.texto()).not.toContain('Comprovante de renda');
    expect(aba.close).toHaveBeenCalled();
  });

  const SEM_CONFIRMACAO = 'Não foi possível confirmar se você ainda tem acesso a este cadastro.';
  const CONFIRMAR = 'Confirmar o acesso de novo';

  async function negarOArquivoComAReleituraFalhando(): Promise<void> {
    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  }

  it('o 403 com a releitura em erro mantém o cadastro e diz que não confirmou', async () => {
    await negarOArquivoComAReleituraFalhando();

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).toContain('Comprovante de renda');
    expect(document.activeElement?.textContent).toContain(SEM_CONFIRMACAO);
  });

  it('a falha de rede na releitura também não é fim do acesso', async () => {
    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 403, {});

    tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).toContain('Comprovante de renda');
  });

  it('confirmar de novo com a leitura aceita tira o aviso e diz que confirmou', async () => {
    await negarOArquivoComAReleituraFalhando();

    await tela.clicar(CONFIRMAR);
    tela.pedidoDoCadastro().flush(cadastroAberto(), { headers: { ETag: '"1"' } });
    await tela.assentar();

    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).toContain('Seu acesso a este cadastro foi confirmado.');
    expect(tela.texto()).toContain('Comprovante de renda');
  });

  it('confirmar de novo com outra falha mantém o aviso e o anuncia', async () => {
    await negarOArquivoComAReleituraFalhando();

    await tela.clicar(CONFIRMAR);
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).toContain('Ainda não foi possível confirmar o seu acesso.');
  });

  it('o aviso fica enquanto uma nova leitura não responde', async () => {
    await negarOArquivoComAReleituraFalhando();
    const leitura = tela.fixture.debugElement.injector.get(LeituraDoCadastro);

    leitura.reler();
    await tela.assentar();
    expect(tela.texto()).toContain(SEM_CONFIRMACAO);

    tela.pedidoDoCadastro().flush(cadastroAberto(), { headers: { ETag: '"2"' } });
    await tela.assentar();
    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
  });

  /** Uma confirmação pedida no aviso e, antes da resposta, outra recusa do arquivo. */
  async function pedirDuasConfirmacoes() {
    await negarOArquivoComAReleituraFalhando();
    await tela.clicar(CONFIRMAR);
    const antiga = tela.pedidoDoCadastro();
    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 403, {});
    return { antiga, nova: tela.pedidoDoCadastro() };
  }

  const lido = { headers: { ETag: '"1"' } };

  it('a falha de uma confirmação antiga não desfaz o êxito da mais nova', async () => {
    const { antiga, nova } = await pedirDuasConfirmacoes();

    nova.flush(cadastroAberto(), lido);
    await tela.assentar();
    await tela.recusar(antiga, 500, {});

    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
  });

  it('o êxito de uma confirmação antiga não é anunciado depois de a nova falhar', async () => {
    const { antiga, nova } = await pedirDuasConfirmacoes();

    await tela.recusar(nova, 500, {});
    antiga.flush(cadastroAberto(), lido);
    await tela.assentar();

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.texto()).not.toContain('foi confirmado');
  });

  it('a confirmação que falha depois de uma releitura não traz o aviso de volta', async () => {
    await negarOArquivoComAReleituraFalhando();
    await tela.clicar(CONFIRMAR);
    const antiga = tela.pedidoDoCadastro();

    tela.fixture.debugElement.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    tela.pedidoDoCadastro().flush(cadastroAberto(), { headers: { ETag: '"2"' } });
    await tela.assentar();
    await tela.recusar(antiga, 500, {});

    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
  });

  it('um segundo clique em confirmar não repete a consulta em andamento', async () => {
    await negarOArquivoComAReleituraFalhando();

    await tela.clicar(CONFIRMAR);
    await tela.clicar(CONFIRMAR);

    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  });

  it('a nova falha de confirmação tira o aviso de acesso confirmado', async () => {
    await negarOArquivoComAReleituraFalhando();
    await tela.clicar(CONFIRMAR);
    tela.pedidoDoCadastro().flush(cadastroAberto(), lido);
    await tela.assentar();

    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.texto()).toContain(SEM_CONFIRMACAO);
    expect(tela.todos('.alert--success')).toHaveLength(0);
    expect(tela.um('ui-regiao-de-aviso').textContent).not.toContain('foi confirmado');
  });

  it('retirado o cadastro, a falta de confirmação deixa de ser dita', async () => {
    await negarOArquivoComAReleituraFalhando();
    await tela.clicar(CONFIRMAR);
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    await tela.clicar(CONFIRMAR);
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(tela.um('ui-regiao-de-aviso').textContent).not.toContain('foi possível confirmar');
  });

  it('retirado o cadastro, a confirmação anterior deixa de ser dita', async () => {
    await negarOArquivoComAReleituraFalhando();
    await tela.clicar(CONFIRMAR);
    tela.pedidoDoCadastro().flush(cadastroAberto(), lido);
    await tela.assentar();
    expect(tela.todos('.alert--success')).toHaveLength(1);

    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(tela.todos('.alert--success')).toHaveLength(0);
    expect(tela.um('ui-regiao-de-aviso').textContent).not.toContain('foi confirmado');
  });

  it('confirmar de novo com a leitura recusada tira o cadastro da tela', async () => {
    await negarOArquivoComAReleituraFalhando();

    await tela.clicar(CONFIRMAR);
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(tela.texto()).not.toContain('Comprovante de renda');
    expect(tela.texto()).not.toContain(SEM_CONFIRMACAO);
  });

  it('no 503 de registro do acesso oferece tentar de novo, com novo pedido', async () => {
    await tela.clicar(NOME);
    await tela.recusar(tela.http.expectOne(URL_DO_ACESSO), 503, {
      code: 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar',
    });

    expect(tela.texto()).toContain('Não foi possível registrar o seu acesso ao arquivo');
    await tela.clicar('Tentar de novo');
    expect(document.activeElement).toBe(tela.botao(NOME));
    entregar();
    await tela.assentar();
    expect(aba.location.href).toBe(ENDERECO);
  });
});
