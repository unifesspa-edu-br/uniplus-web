import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ESCRITA, Pagina, montarPagina, oferta, problema } from './ofertas-curso.testing';

const CODIGO = 'uniplus.configuracao.oferta_curso.';
const EM_USO = `${CODIGO}codigo_ja_em_uso`;

describe('OfertasCursoPage — recusas somadas por campo', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina();
  });
  afterEach(() => p.encerrar());

  const erroDe = (seletor: string): string | undefined =>
    p.elemento(seletor).closest('.field')?.querySelector('.field__error')?.textContent?.trim();

  it('o 409 do código em uso, na criação, aparece no campo código', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(
      ...problema(409, {
        code: EM_USO,
        title: 'Código em uso',
        errors: [{ field: 'codigo', code: EM_USO, message: 'Já existe oferta com este código.' }],
      }),
    );
    await p.propagar();

    expect(erroDe('[formcontrolname="codigo"]')).toBe('Já existe oferta com este código.');
    expect(p.edicao.erro()).toBeNull();
  });

  it('o 409 do código em uso, na atualização (corrida do índice), aparece no campo código', async () => {
    await p.abrirEdicao();
    (await p.enviar(`${ESCRITA}/${oferta.id}`)).flush(
      ...problema(409, {
        code: EM_USO,
        title: 'Código em uso',
        errors: [{ field: 'codigo', code: EM_USO, message: 'Outra oferta viva usa este código.' }],
      }),
    );
    await p.propagar();

    expect(erroDe('[formcontrolname="codigo"]')).toBe('Outra oferta viva usa este código.');
  });

  it('as vagas anuais abaixo da soma das turmas são recusadas no campo das vagas anuais', async () => {
    const codigo = `${CODIGO}vagas_anuais_abaixo_das_turmas`;
    const mensagem =
      'As vagas anuais autorizadas não podem ficar abaixo da soma das vagas das turmas de ingresso de um ano.';
    await p.abrirEdicao();
    p.preencher('vagasAnuaisAutorizadas', '20');
    (await p.enviar(`${ESCRITA}/${oferta.id}`)).flush(
      ...problema(422, {
        code: codigo,
        title: 'Vagas anuais abaixo das turmas',
        errors: [{ field: 'vagasAnuaisAutorizadas', code: codigo, message: mensagem }],
      }),
    );
    await p.propagar();

    expect(erroDe('[formcontrolname="vagasAnuaisAutorizadas"]')).toBe(mensagem);
    expect(p.edicao.aberto()).toBe(true);
  });

  it('na atualização, o 422 com lista mostra cada recusa no seu campo, com o código por último', async () => {
    await p.abrirEdicao();
    (await p.enviar(`${ESCRITA}/${oferta.id}`)).flush(
      ...problema(422, {
        code: `${CODIGO}e_mec_codigo_tamanho`,
        title: 'Dados inválidos',
        errors: [
          {
            field: 'codigoEmec',
            code: `${CODIGO}e_mec_codigo_tamanho`,
            message: 'Código e-MEC longo.',
          },
          {
            field: 'vagasAnuaisAutorizadas',
            code: `${CODIGO}vagas_anuais_negativas`,
            message: 'Vagas negativas.',
          },
          {
            field: 'codigo',
            code: `${CODIGO}codigo_formato_invalido`,
            message: 'Código inválido.',
          },
        ],
      }),
    );
    await p.propagar();

    expect(erroDe('[formcontrolname="codigoEmec"]')).toBe('Código e-MEC longo.');
    expect(erroDe('[formcontrolname="vagasAnuaisAutorizadas"]')).toBe('Vagas negativas.');
    expect(erroDe('[formcontrolname="codigo"]')).toBe('Código inválido.');
  });

  it('curso, local e unidade ofertante ausentes são recusados juntos, cada um no seu campo', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(
      ...problema(422, {
        code: 'uniplus.validacao.obrigatorio',
        title: 'Dados inválidos',
        errors: [
          { field: 'cursoId', code: 'uniplus.validacao.obrigatorio', message: 'Informe o curso.' },
          {
            field: 'localOfertaId',
            code: 'uniplus.validacao.obrigatorio',
            message: 'Informe o local.',
          },
          {
            field: 'unidadeOfertanteOrigemId',
            code: 'uniplus.validacao.obrigatorio',
            message: 'Informe a unidade ofertante.',
          },
        ],
      }),
    );
    await p.propagar();

    expect(erroDe('#cfg-oferta-curso-id')).toBe('Informe o curso.');
    expect(erroDe('#cfg-oferta-local-id')).toBe('Informe o local.');
    expect(erroDe('#cfg-oferta-unidade-id')).toBe('Informe a unidade ofertante.');
    expect(p.edicao.erro()).toBeNull();
  });

  it('o 422 que aponta o curso pelo código e traz causa de outro campo não põe o título no curso', async () => {
    await p.abrirCadastro();
    (await p.enviar()).flush(
      ...problema(422, {
        code: `${CODIGO}curso_inexistente_ou_removido`,
        title: 'Curso removido',
        errors: [{ field: 'codigoEmec', code: 'tamanho', message: 'Código e-MEC longo.' }],
      }),
    );
    await p.propagar();

    expect(erroDe('[formcontrolname="codigoEmec"]')).toBe('Código e-MEC longo.');
    expect(erroDe('#cfg-oferta-curso-id')).toBeUndefined();
    expect(p.elemento('#cfg-oferta-curso-id').getAttribute('aria-invalid')).not.toBe('true');
  });
});
