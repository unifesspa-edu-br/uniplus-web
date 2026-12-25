import registro from '@uniplus/shared-data/openapi/codigos-de-erro.json';
import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';

import {
  mensagensDaRecusaDaComposicao,
  recusaVista,
  TEXTOS_DAS_RECUSAS_DA_COMPOSICAO,
} from './recusas-da-composicao';

const CODIGOS_DO_REGISTRO = new Set(registro.codigos.map(({ codigo }) => codigo));

function problema(parcial: Partial<ProblemDetails>): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Título da API',
    status: 422,
    code: 'uniplus.selecao.banca.vigencia_invalida',
    traceId: '',
    ...parcial,
  };
}

describe('TEXTOS_DAS_RECUSAS_DA_COMPOSICAO', () => {
  it.each(Object.keys(TEXTOS_DAS_RECUSAS_DA_COMPOSICAO))(
    'o código %s existe no registro de códigos de erro da API',
    (sufixo) => {
      expect(CODIGOS_DO_REGISTRO).toContain(`uniplus.selecao.banca.${sufixo}`);
    },
  );

  it('diz o que fazer em cada texto, sem deixar texto vazio', () => {
    for (const texto of Object.values(TEXTOS_DAS_RECUSAS_DA_COMPOSICAO)) {
      expect(texto.trim().length).toBeGreaterThan(20);
      expect(texto.endsWith('.')).toBe(true);
    }
  });
});

describe('mensagensDaRecusaDaComposicao', () => {
  it('usa o texto próprio do código da recusa', () => {
    expect(mensagensDaRecusaDaComposicao(problema({}))).toEqual([
      TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['vigencia_invalida'],
    ]);
  });

  it('mostra uma mensagem para cada causa acumulada, na ordem da API, sem repetir', () => {
    const causas = [
      { code: 'uniplus.selecao.banca.titulares_fora_do_declarado', message: 'a' },
      { code: 'uniplus.selecao.banca.presidencia_fora_do_declarado', message: 'b' },
      { code: 'uniplus.selecao.banca.titulares_fora_do_declarado', message: 'c' },
    ];

    expect(mensagensDaRecusaDaComposicao(problema({ errors: causas }))).toEqual([
      TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['titulares_fora_do_declarado'],
      TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['presidencia_fora_do_declarado'],
    ]);
  });

  it('mostra a mensagem da API quando o código não é da composição', () => {
    const recusa = problema({
      code: 'uniplus.idempotency.key_ausente',
      title: 'Chave ausente',
      detail: 'Envie a chave de idempotência.',
    });

    expect(mensagensDaRecusaDaComposicao(recusa)).toEqual(['Envie a chave de idempotência.']);
  });

  it('mostra o título quando a API não deu detalhe nem causas', () => {
    const recusa = problema({ code: 'uniplus.auth.sem_permissao', title: 'Sem permissão' });

    expect(mensagensDaRecusaDaComposicao(recusa)).toEqual(['Sem permissão']);
  });
});

describe('recusaVista', () => {
  const campos = { vigencia_invalida: 'vigenteAte' };

  it('marca o campo com o texto da causa dele e lista todas as causas, com código, no aviso', () => {
    const recusa = problema({
      errors: [
        { code: 'uniplus.selecao.banca.vigencia_invalida', message: 'a' },
        { code: 'uniplus.selecao.banca.configuracao_nao_publicada', message: 'b' },
      ],
    });

    const vista = recusaVista({ problema: recusa, incerta: false }, campos);

    expect(vista.campos).toEqual({
      vigenteAte: TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['vigencia_invalida'],
    });
    expect(vista.gerais).toEqual([
      {
        codigo: 'uniplus.selecao.banca.vigencia_invalida',
        mensagem: TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['vigencia_invalida'],
        pagina: null,
      },
      {
        codigo: 'uniplus.selecao.banca.configuracao_nao_publicada',
        mensagem: TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['configuracao_nao_publicada'],
        pagina: null,
      },
    ]);
    expect(vista.incerta).toBe(false);
  });

  it('lista causas de mesmo texto e códigos diferentes, e não repete a mesma causa', () => {
    const recusa = problema({
      errors: [
        { code: 'uniplus.auth.a', message: 'Mesmo texto' },
        { code: 'uniplus.auth.b', message: 'Mesmo texto' },
        { code: 'uniplus.auth.b', message: 'Mesmo texto' },
      ],
    });

    const vista = recusaVista({ problema: recusa, incerta: false }, {});

    expect(vista.gerais.map((aviso) => aviso.codigo)).toEqual(['uniplus.auth.a', 'uniplus.auth.b']);
  });

  it('diz só que o resultado é incerto quando não houve resposta', () => {
    expect(recusaVista({ problema: null, incerta: true }, campos)).toEqual({
      campos: {},
      gerais: [],
      incerta: true,
    });
  });

  it('não mostra nada sem recusa', () => {
    expect(recusaVista(null, campos)).toEqual({ campos: {}, gerais: [], incerta: false });
  });
});
