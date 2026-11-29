import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recusasDoControle } from '../../shared/formulario';
import { MODALIDADE_REGIONAL, PaginaDaModalidade } from './modalidade-form.page.testing';
import { BASE, URL_ADMIN as URL_DA_EDICAO } from './modalidades-de-teste.testing';

const URL_CRIACAO = `${BASE}/api/configuracao/admin/modalidades`;
const CODIGO = 'uniplus.configuracao.modalidade';
const REGRA_MALFORMADA = `${CODIGO}.regra_malformada`;
const COERENCIA = `${CODIGO}.coerencia_recusada`;

describe('ModalidadeFormPage — recusas somadas e modalidade que sumiu', () => {
  let pagina: PaginaDaModalidade;

  beforeEach(() => {
    pagina = new PaginaDaModalidade();
  });

  afterEach(() => {
    pagina.verificar();
  });

  const preencherValido = async (): Promise<void> => {
    await pagina.montar();
    pagina.setControl('codigo', 'ZZ_TESTE');
    pagina.setControl('nome', 'Modalidade de teste Alfa');
    pagina.setControl('naturezaLegal', 'AMPLA');
    pagina.edicao.aoMudarNatureza();
    pagina.setControl('composicaoVagas', 'RESTANTE_DAS_VAGAS_OFERTADAS');
    pagina.edicao.aoMudarComposicao();
  };

  const responder = (url: string, status: number, corpo: Record<string, unknown>): void => {
    pagina.edicao.salvar();
    pagina.controller
      .expectOne(url)
      .flush(JSON.stringify({ type: 'about:blank', traceId: 't', status, ...corpo }), {
        status,
        statusText: 'Recusa',
        headers: { 'content-type': 'application/problem+json' },
      });
  };

  /** O controle de formulário na tela: aria-invalid e a mensagem no elemento ligado por aria-describedby. */
  const conferirRecusaNaTela = (controle: string, mensagem: string): void => {
    const campo = pagina.fixture.nativeElement.querySelector(
      `[formcontrolname="${controle}"]`,
    ) as HTMLElement;
    const ligados = (campo.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter((id) => id !== '')
      .map((id) => pagina.fixture.nativeElement.querySelector(`#${id}`) as HTMLElement | null);
    const dono = ligados.find((el) => el?.textContent?.includes(mensagem) === true);

    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(dono?.getAttribute('role')).toBe('alert');
  };

  it('mostra juntas a recusa da regra e a da coerência, na ordem em que a API as devolve', async () => {
    await preencherValido();

    responder(URL_CRIACAO, 422, {
      title: 'Dados inválidos',
      code: REGRA_MALFORMADA,
      errors: [
        {
          field: 'regraDeAplicabilidade',
          code: REGRA_MALFORMADA,
          message: 'A regra está malformada.',
        },
        {
          field: 'NaturezaLegal',
          code: COERENCIA,
          message: 'A natureza não combina com a composição.',
        },
      ],
    });
    await pagina.atualizar();

    expect(pagina.edicao.aplicabilidade.recusas()).toEqual(['A regra está malformada.']);
    expect(
      recusasDoControle(pagina.edicao.form.controls.naturezaLegal).map((r) => r.mensagem),
    ).toEqual(['A natureza não combina com a composição.']);
    conferirRecusaNaTela('naturezaLegal', 'A natureza não combina com a composição.');
  });

  it('mostra cada recusa de um conflito no campo dela quando a API traz a lista no 409', async () => {
    await preencherValido();

    responder(URL_CRIACAO, 409, {
      title: 'Conflito',
      code: `${CODIGO}.codigo_ja_existe`,
      errors: [
        { field: 'Codigo', code: `${CODIGO}.codigo_ja_existe`, message: 'Código em uso.' },
        { field: 'Nome', code: `${CODIGO}.nome_ja_existe`, message: 'Nome em uso.' },
      ],
    });
    await pagina.atualizar();

    expect(recusasDoControle(pagina.edicao.form.controls.codigo)).toHaveLength(1);
    expect(recusasDoControle(pagina.edicao.form.controls.nome)).toHaveLength(1);
    expect(pagina.edicao.erro()).toBeNull();
    conferirRecusaNaTela('codigo', 'Código já utilizado por outra modalidade viva.');
    conferirRecusaNaTela('nome', 'Já existe uma modalidade ativa com este nome');
  });

  it('leva à área geral a recusa de campo sem controle, junto da recusa que marcou o campo', async () => {
    await preencherValido();

    responder(URL_CRIACAO, 409, {
      title: 'Conflito',
      code: `${CODIGO}.nome_ja_existe`,
      errors: [
        { field: 'Nome', code: `${CODIGO}.nome_ja_existe`, message: 'Nome em uso.' },
        { field: 'CampoNovo', code: `${CODIGO}.campo_novo`, message: 'Campo novo recusado.' },
      ],
    });
    await pagina.atualizar();

    expect(recusasDoControle(pagina.edicao.form.controls.nome)).toHaveLength(1);
    expect(pagina.edicao.erro()).toBe(`Campo novo recusado. (${CODIGO}.campo_novo)`);
  });

  it('mantém como mensagem geral o 409 da modalidade legal fixa, que vem sem lista', async () => {
    await pagina.editar(MODALIDADE_REGIONAL);

    responder(`${URL_DA_EDICAO}/${MODALIDADE_REGIONAL.id}`, 409, {
      title: 'Modalidade legal fixa',
      code: `${CODIGO}.legal_fixa`,
    });
    await pagina.atualizar();

    expect(pagina.edicao.erro()).toBe('Modalidade legal fixa');
    expect(recusasDoControle(pagina.edicao.form.controls.nome)).toEqual([]);
  });

  it('na atualização, o 404 vence a lista de recusas e leva de volta à lista', async () => {
    await pagina.editar(MODALIDADE_REGIONAL);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    responder(`${URL_DA_EDICAO}/${MODALIDADE_REGIONAL.id}`, 404, {
      title: 'Modalidade não encontrada',
      code: `${CODIGO}.nao_encontrada`,
      errors: [{ field: 'Nome', code: `${CODIGO}.nome_tamanho`, message: 'Tamanho inválido.' }],
    });
    await pagina.atualizar();

    expect(navegar).toHaveBeenCalledTimes(1);
    expect(recusasDoControle(pagina.edicao.form.controls.nome)).toEqual([]);
    expect(pagina.edicao.erro()).toBeNull();
  });
});
