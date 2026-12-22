import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  conferirAcessibilidade,
  simularGeometriaDoDocumento,
} from '../../shared/acessibilidade/regiao-viva.testing';
import {
  BETINA,
  CEPS,
  CTIC,
  DAVI,
  LIA,
  PaginaDeAssinantes,
  URL_DAS_UNIDADES,
  abrirAssinantes,
  perfilNaUnidade,
  recusa,
  urlDaUnidade,
  urlDoAssinante,
} from './assinantes.testing';

const CONTATOS = { id: BETINA.id, email: 'betina@exemplo.invalid', telefone: '94991234567' };
const URL_DE_BETINA = urlDoAssinante(BETINA.id);
const CODIGO = 'uniplus.configuracao.cadastro_de_assinantes';
const unidade = (id: string, sigla: string, vigenciaFim: string | null = null) => ({
  id,
  sigla,
  nome: `Unidade ${sigla}`,
  vigenciaInicio: '2020-01-01',
  vigenciaFim,
});

describe('Alteração e ações sobre o assinante', () => {
  let pagina: PaginaDeAssinantes;

  beforeEach(async () => {
    pagina = await abrirAssinantes({
      perfis: [perfilNaUnidade(CTIC, 'CTIC'), perfilNaUnidade(CEPS, 'CEPS')],
    });
    await pagina.escolher(CTIC);
    await pagina.responder([BETINA, DAVI, LIA]);
  });

  afterEach(() => {
    pagina.http.verify();
    pagina.raiz.remove();
    TestBed.resetTestingModule();
  });

  const acoesDe = (nome: string): string[] =>
    Array.from(
      pagina.raiz.querySelectorAll(`tbody button[aria-label$=" ${nome}"]`),
      (botao) => botao.getAttribute('aria-label')?.replace(` ${nome}`, '') ?? '',
    );

  const botao = (rotulo: string): string => `button[aria-label="${rotulo}"]`;

  async function responderLeituras(cadastro = BETINA, contatos = CONTATOS): Promise<void> {
    pagina.http.expectOne(URL_DE_BETINA).flush(cadastro);
    await pagina.propagar();
    pagina.http.expectOne(`${URL_DE_BETINA}/contatos`).flush(contatos);
    await pagina.propagar();
  }

  async function editarBetina(): Promise<void> {
    await pagina.clicar(botao('Editar Betina Neves'));
    await responderLeituras();
  }

  it('oferece a cada pessoa só as ações que a situação dela permite', () => {
    expect(acoesDe('Betina Neves')).toEqual([
      'Ver contatos de',
      'Editar',
      'Reenviar convite para',
      'Transferir',
      'Desativar',
      'Remover',
    ]);
    expect(acoesDe('Davi Rocha')).toEqual(['Ver contatos de', 'Editar', 'Transferir', 'Desativar']);
    expect(acoesDe('Lia Campos')).toEqual(['Ver contatos de', 'Editar', 'Transferir', 'Reativar']);
  });

  it('lê os contatos só quando pedidos e os descarta ao fechar', async () => {
    expect(pagina.texto()).not.toContain(CONTATOS.email);
    await pagina.clicar(botao('Ver contatos de Betina Neves'));
    const cadastro = pagina.http.expectOne(URL_DE_BETINA);
    pagina.http.expectNone(`${URL_DE_BETINA}/contatos`);
    cadastro.flush(BETINA);
    await pagina.propagar();
    const contatos = pagina.http.expectOne(`${URL_DE_BETINA}/contatos`);
    expect(contatos.request.headers.get('Accept')).toContain('contatos-de-assinante.v1');
    contatos.flush(CONTATOS);
    await pagina.propagar();

    expect(pagina.texto()).toContain(CONTATOS.email);
    expect(pagina.texto()).toContain('(94) 99123-4567');
    expect(pagina.texto()).toContain('Cada consulta dos contatos fica registrada.');

    await pagina.clicar('cfg-contatos-do-assinante .btn--tertiary');
    expect(pagina.texto()).not.toContain(CONTATOS.email);
  });

  it('trocar de unidade fecha os contatos sem ler de novo', async () => {
    await pagina.clicar(botao('Ver contatos de Betina Neves'));
    await responderLeituras();

    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);

    expect(pagina.texto()).not.toContain(CONTATOS.email);
  });

  it('altera só o que mudou, sobre a versão lida, sem permitir mudar o CPF', async () => {
    await pagina.clicar(botao('Editar Betina Neves'));
    await pagina.clicar(pagina.salvarAlteracao);
    await responderLeituras();
    const cpf = pagina.elemento<HTMLInputElement>('#cfg-assinante-alteracao-cpf-lido');
    expect(cpf.readOnly).toBe(true);
    expect(cpf.value).toBe(BETINA.cpfMascarado);

    await pagina.preencherAlteracao('nome', 'Betina Neves Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    const alteracao = pagina.http.expectOne(URL_DE_BETINA);
    expect(alteracao.request.method).toBe('PATCH');
    expect(alteracao.request.body).toEqual({ nome: 'Betina Neves Lima' });
    expect(alteracao.request.headers.get('If-Match')).toBe('"3"');
    alteracao.flush(BETINA);
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(pagina.anuncio()).toContain('Assinante alterado.');
  });

  it('sem mudança, não envia a alteração', async () => {
    await editarBetina();
    await pagina.clicar(pagina.salvarAlteracao);

    pagina.http.expectNone(() => true);
    expect(pagina.anuncio()).toContain('Nenhum dado foi alterado.');
  });

  it('avisa do novo convite ao trocar o e-mail de quem não aceitou', async () => {
    await editarBetina();
    expect(pagina.texto()).not.toContain('um novo convite é enviado');

    await pagina.preencherAlteracao('email', 'novo@exemplo.invalid');

    expect(pagina.texto()).toContain('um novo convite é enviado');
  });

  it('com a versão antiga, relê, mantém o digitado e atualiza o que não foi tocado', async () => {
    await editarBetina();
    await pagina.preencherAlteracao('email', 'novo@exemplo.invalid');
    await pagina.clicar(pagina.salvarAlteracao);
    pagina.http
      .expectOne(URL_DE_BETINA)
      .flush(...recusa(412, `${CODIGO}.precondicao_falhou`, 'O cadastro mudou'));
    await pagina.propagar();
    pagina.http.expectOne(urlDaUnidade(CTIC)).flush([BETINA]);
    await responderLeituras({ ...BETINA, nome: 'Betina N. Lima', versaoDoCadastro: 4 });

    expect(pagina.campoDaAlteracao('email').value).toBe('novo@exemplo.invalid');
    expect(pagina.campoDaAlteracao('nome').value).toBe('Betina N. Lima');

    await pagina.clicar(pagina.salvarAlteracao);
    const segunda = pagina.http.expectOne(URL_DE_BETINA);
    expect(segunda.request.body).toEqual({ email: 'novo@exemplo.invalid' });
    expect(segunda.request.headers.get('If-Match')).toBe('"4"');
    segunda.flush(BETINA);
    await pagina.propagar();
    await pagina.responder([BETINA]);
  });

  it('fechar o painel pelo X descarta os contatos lidos', async () => {
    await editarBetina();
    await pagina.clicar('cfg-assinante-formulario[modo="editar"] button[aria-label="Fechar"]');

    expect(pagina.campoDaAlteracao('email').value).toBe('');
    expect(pagina.campoDaAlteracao('telefone').value).toBe('');

    await editarBetina();
    await pagina.clicar('cfg-assinante-formulario[modo="editar"] button[aria-label="Fechar"]');
    await pagina.clicar(botao('Ver contatos de Betina Neves'));
    await responderLeituras();
    await pagina.clicar('cfg-contatos-do-assinante .btn--tertiary');
  });

  it('se a releitura falha após a versão antiga, mantém o digitado e bloqueia o envio', async () => {
    await editarBetina();
    await pagina.preencherAlteracao('nome', 'Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    pagina.http
      .expectOne(URL_DE_BETINA)
      .flush(...recusa(412, `${CODIGO}.precondicao_falhou`, 'O cadastro mudou'));
    await pagina.propagar();
    pagina.http.expectOne(urlDaUnidade(CTIC)).flush([BETINA]);
    pagina.http.expectOne(URL_DE_BETINA).flush(null, { status: 500, statusText: 'Erro' });
    await pagina.propagar();

    expect(pagina.texto()).toContain('Não foi possível carregar o assinante');
    expect(pagina.campoDaAlteracao('nome').value).toBe('Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    pagina.http.expectNone(URL_DE_BETINA);
  });

  it('sem resposta na alteração, diz que o resultado não foi confirmado e relê', async () => {
    await editarBetina();
    await pagina.preencherAlteracao('nome', 'Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    pagina.http.expectOne(URL_DE_BETINA).error(new ProgressEvent('error'));
    await pagina.propagar();
    pagina.http.expectOne(urlDaUnidade(CTIC)).flush([BETINA]);
    await responderLeituras();

    expect(pagina.texto()).toContain('Não foi possível confirmar se a alteração foi feita.');
    expect(pagina.campoDaAlteracao('nome').value).toBe('Betina Lima');
  });

  it('quem perde a permissão ao salvar tem o painel fechado e é avisado', async () => {
    await editarBetina();
    await pagina.preencherAlteracao('nome', 'Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    pagina.http
      .expectOne(URL_DE_BETINA)
      .flush(...recusa(404, `${CODIGO}.nao_encontrado`, 'Cadastro não encontrado'));
    await pagina.propagar();
    await pagina.responder([DAVI]);

    expect(pagina.anuncio()).toContain('Não foi possível alterar o assinante.');
    expect(pagina.campoDaAlteracao('nome').value).toBe('');
  });

  it('trocar de unidade durante o envio descarta o que estava no painel', async () => {
    await editarBetina();
    await pagina.preencherAlteracao('nome', 'Betina Lima');
    await pagina.clicar(pagina.salvarAlteracao);
    const alteracao = pagina.http.expectOne(URL_DE_BETINA);

    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);
    alteracao.flush(...recusa(400, 'uniplus.validacao', 'Dados inválidos'));
    await pagina.propagar();

    expect(pagina.campoDaAlteracao('email').value).toBe('');
    expect(pagina.campoDaAlteracao('nome').value).toBe('');
  });

  it('desativa só depois de confirmar', async () => {
    await pagina.clicar(botao('Desativar Betina Neves'));
    await pagina.clicar('[data-testid="confirm-dialog-cancel"]');
    pagina.http.expectNone(`${URL_DE_BETINA}/desativacao`);

    await pagina.clicar(botao('Desativar Betina Neves'));
    await pagina.clicar('[data-testid="confirm-dialog-confirm"]');
    const desativacao = pagina.http.expectOne(`${URL_DE_BETINA}/desativacao`);
    expect(desativacao.request.headers.get('If-Match')).toBe('"3"');
    desativacao.flush(BETINA);
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(pagina.anuncio()).toContain('Assinante desativado.');
  });

  it('remove quem nunca aceitou', async () => {
    await pagina.clicar(botao('Remover Betina Neves'));
    await pagina.clicar('[data-testid="confirm-dialog-confirm"]');
    const remocao = pagina.http.expectOne(URL_DE_BETINA);
    expect(remocao.request.method).toBe('DELETE');
    remocao.flush(null, { status: 204, statusText: 'No Content' });
    await pagina.propagar();
    await pagina.responder([DAVI]);

    expect(pagina.anuncio()).toContain('Assinante removido.');
  });

  it('reativa e avisa do novo convite', async () => {
    await pagina.clicar(botao('Reativar Lia Campos'));
    expect(pagina.texto()).toContain('recebe um novo convite');
    await pagina.clicar('[data-testid="confirm-dialog-confirm"]');
    pagina.http.expectOne(`${urlDoAssinante(LIA.id)}/reativacao`).flush(LIA);
    await pagina.propagar();
    await pagina.responder([LIA]);
  });

  it('transfere para uma unidade em vigor, que não seja a atual', async () => {
    await pagina.clicar(botao('Transferir Betina Neves'));
    pagina.http
      .expectOne((pedido) => pedido.url.startsWith(URL_DAS_UNIDADES))
      .flush([unidade(CTIC, 'CTIC'), unidade(CEPS, 'CEPS'), unidade('x', 'EXTINTA', '2021-01-01')]);
    await pagina.propagar();
    await pagina.clicar('[data-testid="transferencia-confirmar"]');
    expect(pagina.texto()).toContain('Selecione a unidade de destino.');

    const campo = pagina.elemento<HTMLInputElement>('cfg-transferencia-de-assinante input');
    campo.click();
    await pagina.propagar();
    const opcoes = pagina.raiz.querySelectorAll('cfg-transferencia-de-assinante [role="option"]');
    expect(Array.from(opcoes, (opcao) => opcao.textContent?.trim())).toEqual([
      'CEPS — Unidade CEPS',
    ]);
    opcoes[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await pagina.propagar();
    await pagina.clicar('[data-testid="transferencia-confirmar"]');

    const envio = pagina.http.expectOne(`${URL_DE_BETINA}/transferencia`);
    expect(envio.request.body).toEqual({ unidadeDeDestinoId: CEPS });
    envio.flush(...recusa(422, `${CODIGO}.unidade_nao_ativa`, 'A unidade não está em vigor'));
    await pagina.propagar();
    expect(pagina.texto()).toContain('A unidade não está em vigor');

    await pagina.clicar('[data-testid="transferencia-confirmar"]');
    pagina.http.expectOne(`${URL_DE_BETINA}/transferencia`).flush(BETINA);
    await pagina.propagar();
    await pagina.responder([DAVI]);
    expect(pagina.anuncio()).toContain('Assinante transferido.');
  });

  it('o formulário de alteração não tem violação de acessibilidade detectável', async () => {
    const repor = simularGeometriaDoDocumento();
    await editarBetina();

    const resultado = await conferirAcessibilidade(
      pagina.elemento('cfg-assinante-formulario[modo="editar"] dialog'),
    );
    repor();

    expect(resultado.violations).toEqual([]);
  });
});
