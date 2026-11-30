import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  Pagina,
  aviso,
  montarPagina,
  preliminar,
  problema,
} from './tipos-ato-cadastro.testing';

const SOBREPOSTA = {
  code: 'uniplus.publicacoes.tipo_ato.vigencia_sobreposta',
  title: 'Vigência sobreposta',
};
const CODIGO_ALTERADO = 'uniplus.publicacoes.tipo_ato.codigo_imutavel';
const MENSAGEM_SOBREPOSICAO = 'Já existe vigência deste código cobrindo o período.';
const sobreposicao = () =>
  problema(409, {
    code: SOBREPOSTA.code,
    title: SOBREPOSTA.title,
    errors: [{ field: 'vigenciaInicio', code: SOBREPOSTA.code, message: MENSAGEM_SOBREPOSICAO }],
  });

describe('TiposAtoPage — recusas somadas e sobreposição de vigência', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina([preliminar, aviso]);
  });
  afterEach(() => p.http.verify());

  const chaveDe = (req: { request: { headers: { get(n: string): string | null } } }) =>
    req.request.headers.get('Idempotency-Key');
  const expectRecusaNoCampo = (nome: string, mensagem: string): void => {
    const controle = p.campo(nome);
    const erro = controle.closest('.field')?.querySelector('.field__error');
    expect(controle.getAttribute('aria-invalid')).toBe('true');
    expect(erro?.textContent?.trim()).toBe(mensagem);
    expect(erro?.getAttribute('role')).toBe('alert');
    expect(controle.getAttribute('aria-describedby')).toBe(erro?.id);
  };

  it('a sobreposição (409 com errors[]) aparece no início da vigência, renova a chave e mantém o formulário', async () => {
    await p.abrirCadastro();
    const primeira = await p.enviar();
    const chave = chaveDe(primeira);
    primeira.flush(...sobreposicao());
    await p.propagar();
    await p.propagar();

    expectRecusaNoCampo('vigenciaInicio', MENSAGEM_SOBREPOSICAO);
    expect(p.fixture.nativeElement.querySelectorAll('.field.is-error').length).toBe(1);
    expect(p.erros).not.toHaveBeenCalled();
    expect(p.edicao.aberto()).toBe(true);
    expect(chaveDe(await p.enviar())).not.toBe(chave);
  });

  it('a sobreposição sem erros de campo mostra o título da API', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(...problema(409, SOBREPOSTA));
    await p.propagar();
    expect(p.edicao.erro()).toBe(SOBREPOSTA.title);
  });

  it('a sobreposição na edição também vai ao início da vigência', async () => {
    await p.abrirEdicao(aviso);
    (await p.enviar(`${ESCRITA}/${aviso.id}`)).flush(...sobreposicao());
    await p.propagar();
    await p.propagar();

    expectRecusaNoCampo('vigenciaInicio', MENSAGEM_SOBREPOSICAO);
    expect(p.erros).not.toHaveBeenCalled();
  });

  it('o código alterado (422 único) aparece no campo de código', async () => {
    await p.abrirEdicao(aviso);
    const recusa = problema(422, {
      code: CODIGO_ALTERADO,
      errors: [{ field: 'codigo', code: CODIGO_ALTERADO, message: 'O código não pode mudar.' }],
    });
    (await p.enviar(`${ESCRITA}/${aviso.id}`)).flush(...recusa);
    await p.propagar();
    await p.propagar();

    expectRecusaNoCampo('codigo', 'O código não pode mudar.');
  });

  it('na criação, campos recusados e a sobreposição vêm somados e cada um vai ao seu campo', async () => {
    await p.abrirCadastro();
    const somadas = problema(422, {
      code: 'uniplus.validacao',
      errors: [
        {
          field: 'Nome',
          code: 'uniplus.publicacoes.tipo_ato.nome_tamanho',
          message: 'Nome longo.',
        },
        { field: 'BaseLegal', code: 'uniplus.validacao', message: 'Base longa.' },
        { field: 'vigenciaInicio', code: SOBREPOSTA.code, message: MENSAGEM_SOBREPOSICAO },
      ],
    });
    (await p.enviar()).flush(...somadas);
    await p.propagar();
    await p.propagar();

    expectRecusaNoCampo('nome', 'Nome longo.');
    expectRecusaNoCampo('baseLegal', 'Base longa.');
    expectRecusaNoCampo('vigenciaInicio', MENSAGEM_SOBREPOSICAO);
  });

  it('na edição, declaração, código alterado e sobreposição vêm somados, cada um no seu campo', async () => {
    await p.abrirEdicao(aviso);
    const somadas = problema(422, {
      code: 'uniplus.validacao',
      errors: [
        { field: 'ExigeAtoCorrigido', code: 'uniplus.validacao', message: 'Declare o atributo.' },
        { field: 'codigo', code: CODIGO_ALTERADO, message: 'O código não pode mudar.' },
        { field: 'vigenciaInicio', code: SOBREPOSTA.code, message: MENSAGEM_SOBREPOSICAO },
      ],
    });
    (await p.enviar(`${ESCRITA}/${aviso.id}`)).flush(...somadas);
    await p.propagar();
    await p.propagar();

    const grupo = p.elemento('fieldset[role="radiogroup"]:last-of-type');
    expect(grupo.querySelector('#exigeAtoCorrigido-erro')?.textContent?.trim()).toBe(
      'Declare o atributo.',
    );
    expectRecusaNoCampo('codigo', 'O código não pode mudar.');
    expectRecusaNoCampo('vigenciaInicio', MENSAGEM_SOBREPOSICAO);
  });
});
