import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';

import {
  mensagensDaRecusaDaComposicao,
  recusaVista,
  TEXTOS_DAS_RECUSAS_DA_COMPOSICAO,
} from './recusas-da-composicao';

/**
 * Os códigos que as rotas de composição, designação, confirmação, revogação e substituição
 * declaram na API (ComposicaoDaBancaErrorCodes), sem o prefixo `uniplus.selecao.banca.`.
 */
const CODIGOS_DA_API = [
  'motivo_invalido',
  'funcao_incompativel',
  'identificacao_da_pessoa_invalida',
  'inicio_da_vigencia_obrigatorio',
  'nao_encontrada',
  'titularidade_desconhecida',
  'funcao_desconhecida',
  'vigencia_invalida',
  'pessoa_repetida_na_composicao',
  'impedida_por_inscricao_no_processo',
  'designacao_ja_registrada',
  'periodo_sobreposto',
  'periodo_fora_da_vigencia',
  'periodo_da_substituicao_invalido',
  'substituida_nao_e_titular',
  'forma_da_substituta_invalida',
  'substituta_nao_e_vice',
  'substituta_nao_e_suplente',
  'atua_em_banca_paralela_no_periodo',
  'designacao_em_montagem',
  'designacao_ja_revogada',
  'substituicao_sem_efeito',
  'designacao_nao_encontrada',
  'substituicao_nao_encontrada',
  'conflito_de_concorrencia',
  'configuracao_nao_publicada',
  'portaria_invalida',
  'sem_designacao_em_montagem',
  'titulares_fora_do_declarado',
  'suplentes_acima_do_declarado',
  'presidencia_fora_do_declarado',
  'vice_fora_do_declarado',
  'titular_em_banca_paralela',
] as const;

function problema(parcial: Partial<ProblemDetails>): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Título da API',
    status: 422,
    code: 'uniplus.selecao.banca.portaria_invalida',
    traceId: '',
    ...parcial,
  };
}

describe('TEXTOS_DAS_RECUSAS_DA_COMPOSICAO', () => {
  it('tem um texto para cada código que a API declara, e nenhum a mais', () => {
    expect(Object.keys(TEXTOS_DAS_RECUSAS_DA_COMPOSICAO).sort()).toEqual(
      [...CODIGOS_DA_API].sort(),
    );
  });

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
      TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['portaria_invalida'],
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
  const campos = { portaria_invalida: 'portaria' };

  it('põe o texto junto do campo quando o código é de um campo e deixa as demais como gerais', () => {
    const recusa = problema({
      errors: [
        { code: 'uniplus.selecao.banca.portaria_invalida', message: 'a' },
        { code: 'uniplus.selecao.banca.configuracao_nao_publicada', message: 'b' },
      ],
    });

    const vista = recusaVista({ problema: recusa, incerta: false }, campos);

    expect(vista.campos).toEqual({
      portaria: TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['portaria_invalida'],
    });
    expect(vista.gerais).toEqual([TEXTOS_DAS_RECUSAS_DA_COMPOSICAO['configuracao_nao_publicada']]);
    expect(vista.incerta).toBe(false);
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
