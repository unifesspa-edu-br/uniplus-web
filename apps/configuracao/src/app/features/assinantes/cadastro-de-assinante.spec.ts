import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  conferirAcessibilidade,
  simularGeometriaDoDocumento,
} from '../../shared/acessibilidade/regiao-viva.testing';
import {
  BETINA,
  CEPS,
  CTIC,
  NOVA_PESSOA,
  PaginaDeAssinantes,
  abrirAssinantes,
  perfilNaUnidade,
  recusa,
  urlDaUnidade,
} from './assinantes.testing';

const CODIGO = 'uniplus.configuracao.cadastro_de_assinantes';

describe('Cadastro de assinante', () => {
  let pagina: PaginaDeAssinantes;

  beforeEach(async () => {
    pagina = await abrirAssinantes({
      perfis: [perfilNaUnidade(CTIC, 'CTIC'), perfilNaUnidade(CEPS, 'CEPS')],
    });
    await pagina.escolher(CTIC);
    await pagina.responder([BETINA]);
  });

  afterEach(() => {
    pagina.http.verify();
    pagina.raiz.remove();
    TestBed.resetTestingModule();
  });

  it('sem os campos, aponta os quatro, foca o primeiro e não envia', async () => {
    await pagina.clicar('#cfg-assinantes-novo');
    await pagina.clicar(pagina.salvar);

    for (const campo of ['nome', 'cpf', 'email', 'telefone'] as const) {
      expect(pagina.erroDe(campo)).not.toBe('');
      expect(pagina.campo(campo).getAttribute('aria-invalid')).toBe('true');
    }
    expect(document.activeElement).toBe(pagina.campo('nome'));
  });

  it('diz o que se espera de CPF, e-mail e telefone fora do formato', async () => {
    await pagina.clicar('#cfg-assinantes-novo');
    await pagina.preencher({ cpf: '111.111.111-11', email: 'rita', telefone: '9491234567890' });
    await pagina.clicar(pagina.salvar);

    expect(pagina.erroDe('cpf')).toBe('Informe um CPF válido.');
    expect(pagina.erroDe('email')).toBe('Informe um endereço de e-mail válido.');
    expect(pagina.erroDe('telefone')).toContain('10 dígitos no fixo, ou 11 no celular');
  });

  it('envia os dados sem espaços nem máscara, com chave de idempotência, uma vez só', async () => {
    const cadastro = await pagina.cadastrar();
    await pagina.clicar(pagina.salvar);

    expect(cadastro.request.body).toEqual({
      nome: 'Rita Moreira',
      cpf: '52998224725',
      email: NOVA_PESSOA.email,
      telefone: '94991234567',
    });
    expect(cadastro.request.headers.get('Idempotency-Key')).toBeTruthy();

    cadastro.flush(BETINA, { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(pagina.drawer().open).toBe(false);
    expect(pagina.campo('cpf').value).toBe('');
    expect(pagina.anuncio()).toContain('O convite foi enviado por e-mail.');
  });

  it('o CPF já cadastrado fica no campo, com o texto da API e o que foi digitado', async () => {
    const cadastro = await pagina.cadastrar();
    cadastro.flush(
      ...recusa(409, `${CODIGO}.cpf_ja_cadastrado`, 'Este CPF já está cadastrado numa unidade'),
    );
    await pagina.propagar();

    expect(pagina.drawer().open).toBe(true);
    expect(pagina.erroDe('cpf')).toBe('Este CPF já está cadastrado numa unidade');
    expect(pagina.campo('email').value).toBe(NOVA_PESSOA.email);
  });

  it('a recusa sem campo vira aviso no formulário', async () => {
    const cadastro = await pagina.cadastrar();
    cadastro.flush(...recusa(400, 'uniplus.validacao', 'A requisição tem dados inválidos'));
    await pagina.propagar();

    expect(pagina.alertaDoFormulario()).toContain('A requisição tem dados inválidos');
    expect(pagina.campo('nome').value).toBe(NOVA_PESSOA.nome);
  });

  it('sem resposta do servidor, reenvia os mesmos dados com a mesma chave', async () => {
    const primeiro = await pagina.cadastrar();
    primeiro.error(new ProgressEvent('error'));
    await pagina.propagar();

    expect(pagina.campo('nome').disabled).toBe(true);
    await pagina.clicar(pagina.salvar);
    const segundo = pagina.http.expectOne(urlDaUnidade(CTIC));

    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush(BETINA, { status: 201, statusText: 'Created' });
    await pagina.propagar();
    await pagina.responder([BETINA]);
  });

  it('a unidade sem permissão de cadastrar fecha o formulário e avisa', async () => {
    const cadastro = await pagina.cadastrar();
    cadastro.flush(...recusa(404, `${CODIGO}.nao_encontrado`, 'Cadastro não encontrado'));
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(pagina.drawer().open).toBe(false);
    expect(pagina.anuncio()).toContain('Não foi possível cadastrar nesta unidade');
  });

  it('cancelar descarta o que foi digitado', async () => {
    await pagina.clicar('#cfg-assinantes-novo');
    await pagina.preencher(NOVA_PESSOA);
    await pagina.clicar(pagina.cancelar);
    await pagina.clicar('#cfg-assinantes-novo');

    expect(pagina.campo('nome').value).toBe('');
    expect(pagina.campo('cpf').value).toBe('');
    expect(pagina.campo('email').value).toBe('');
  });

  it('trocar de unidade fecha o formulário e descarta o que foi digitado', async () => {
    await pagina.clicar('#cfg-assinantes-novo');
    await pagina.preencher(NOVA_PESSOA);
    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);

    expect(pagina.drawer().open).toBe(false);
    expect(pagina.campo('nome').value).toBe('');
    expect(pagina.campo('cpf').value).toBe('');
  });

  it('a recusa que chega com outra unidade na tela avisa e diz de qual é', async () => {
    const recusado = vi.spyOn(TestBed.inject(NotificationService), 'warning');
    const cadastro = await pagina.cadastrar();
    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);
    cadastro.flush(...recusa(409, `${CODIGO}.cpf_ja_cadastrado`, 'Já existe um cadastro'));
    await pagina.propagar();

    expect(recusado).toHaveBeenCalledWith('Unidade CTIC: já existe um cadastro');
    expect(pagina.campo('cpf').value).toBe('');
  });

  it('o formulário com erros não tem violação de acessibilidade detectável', async () => {
    const repor = simularGeometriaDoDocumento();
    await pagina.clicar('#cfg-assinantes-novo');
    await pagina.clicar(pagina.salvar);

    const resultado = await conferirAcessibilidade(pagina.drawer());
    repor();

    expect(resultado.violations).toEqual([]);
  });
});
