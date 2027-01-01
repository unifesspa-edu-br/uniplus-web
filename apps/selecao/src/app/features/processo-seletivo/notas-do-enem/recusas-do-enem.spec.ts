import {
  CLIENT_PROBLEM_CODES,
  MENSAGEM_PEDIDO_NAO_ENVIADO,
  ProblemI18nService,
  type ProblemDetails,
  pedidoNaoEnviado,
} from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { explicarRecusa } from './recusas-do-enem';

const NS = 'uniplus.selecao.notas_do_enem.';
const ID = '0af7651916cd43dd8448eb211c80319c';

function problema(
  status: number,
  code: string,
  extras: Partial<ProblemDetails> = {},
): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Título do servidor',
    status,
    code,
    traceId: ID,
    ...extras,
  };
}

describe('explicarRecusa na importação', () => {
  it('arquivo fora do leiaute diz que nada foi gravado e manda conferir o leiaute', () => {
    const recusa = explicarRecusa(
      problema(422, `${NS}arquivo_fora_do_leiaute`, {
        errors: [
          {
            field: 'arquivo',
            code: `${NS}arquivo_fora_do_leiaute`,
            message: 'Causa da API.',
            posicaoNoArquivo: { linha: 3, coluna: 21 },
          },
        ],
      }),
      'importacao',
    );

    expect(recusa.titulo).toContain('nenhuma nota foi gravada');
    expect(recusa.orientacao).toContain('Confira se o leiaute selecionado');
    expect(recusa.detalhe).toBe('Linha 3, coluna 21.');
    expect(recusa.explicacao).toBe('Título do servidor');
    expect(recusa.causa).toBe('Causa da API.');
  });

  it('extrai apenas a posição do arquivo, sem expor o restante do detail', () => {
    const recusa = explicarRecusa(
      problema(422, `${NS}arquivo_fora_do_leiaute`, {
        detail: 'Conteúdo reservado.',
        errors: [
          {
            field: 'arquivo',
            code: `${NS}arquivo_fora_do_leiaute`,
            message: 'Causa da API.',
            posicaoNoArquivo: { linha: 3, coluna: 21 },
          },
        ],
      }),
      'importacao',
    );

    expect(recusa.detalhe).toBe('Linha 3, coluna 21.');
  });

  it.each(['arquivo_fora_do_leiaute', 'codigo_de_situacao_desconhecido'])(
    'usa a causa %s e sua posição opcional',
    (codigo) => {
      for (const [posicao, detalhe] of [
        [{ linha: 12, coluna: 7 }, 'Linha 12, coluna 7.'],
        [{ linha: 12 }, 'Linha 12.'],
        [undefined, null],
      ] as const) {
        const recusa = explicarRecusa(
          problema(422, `${NS}outro`, {
            detail: 'Linha 99, coluna 99.',
            errors: [
              {
                field: 'arquivo',
                code: `${NS}${codigo}`,
                message: 'Mensagem original da API.',
                ...(posicao && { posicaoNoArquivo: posicao }),
              },
            ],
          }),
          'importacao',
        );
        expect(recusa.explicacao).toBe('Título do servidor');
        expect(recusa.causa).toBe('Mensagem original da API.');
        expect(recusa.detalhe).toBe(detalhe);
        expect(recusa.referencia).toMatchObject({ codigoDoErro: `${NS}${codigo}` });
      }
    },
  );

  it('a recusa não expõe o detail da API', () => {
    const recusa = explicarRecusa(
      problema(422, `${NS}arquivo_vazio`, { detail: 'algo que pode ter conteúdo' }),
      'importacao',
    );

    expect(recusa.detalhe).toBeNull();
  });

  it.each([
    [413, 'Arquivo recusado: nenhuma nota foi gravada.', 'retorno do INEP'],
    [415, 'Arquivo recusado: nenhuma nota foi gravada.', 'arquivo de texto'],
    [400, 'Arquivo recusado: nenhuma nota foi gravada.', 'Escolha o arquivo'],
  ])('status %i sem código mapeado é recusa sem gravação', (status, titulo, trecho) => {
    const recusa = explicarRecusa(
      problema(status, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE),
      'importacao',
    );

    expect(recusa.titulo).toBe(titulo);
    expect(recusa.explicacao + recusa.orientacao).toContain(trecho);
  });

  it('oferta fora do edital orienta a retificar e divulgar de novo', () => {
    const recusa = explicarRecusa(
      problema(422, `${NS}oferta_de_inscricao_fora_do_edital`),
      'importacao',
    );

    expect(recusa.titulo).toContain('nenhuma nota foi gravada');
    expect(recusa.orientacao).toContain('divulgue-a');
  });

  it('processo sem divulgação é reconhecido pelo código do processo, não pelo do domínio', () => {
    const recusa = explicarRecusa(
      problema(404, 'uniplus.selecao.processo_seletivo.nao_encontrado'),
      'importacao',
    );

    expect(recusa.explicacao).toBe('Título do servidor');
    expect(recusa.orientacao).toContain('depois da divulgação');
  });

  it('4xx com código sem mapeamento mostra o título do servidor e que nada foi gravado', () => {
    const recusa = explicarRecusa(problema(409, 'uniplus.selecao.outro_codigo'), 'importacao');

    expect(recusa.titulo).toContain('nenhuma nota foi gravada');
    expect(recusa.explicacao).toBe('Título do servidor');
    expect(recusa.referencia).toEqual({
      origem: 'servidor',
      codigoDoErro: 'uniplus.selecao.outro_codigo',
      identificadorDoPedido: ID,
    });
  });

  it('4xx sintetizado pelo cliente usa o título resolvido', () => {
    const recusa = explicarRecusa(
      problema(404, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE),
      'importacao',
    );

    expect(recusa.explicacao).toBe(
      new ProblemI18nService().resolve(problema(404, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE))
        .title,
    );
  });

  it('rede fora e 5xx não afirmam que nada foi gravado e mandam conferir o histórico', () => {
    for (const status of [0, 500, 503]) {
      const recusa = explicarRecusa(
        problema(status, CLIENT_PROBLEM_CODES.NETWORK_ERROR),
        'importacao',
      );

      expect(recusa.explicacao).toBe(new ProblemI18nService().semResposta().title);
      expect(recusa.titulo).not.toContain('nenhuma nota foi gravada');
      expect(recusa.orientacao).toContain('Confira o histórico de lotes');
    }
  });

  it('leiaute indisponível pede a releitura do catálogo', () => {
    const recusa = explicarRecusa(problema(422, `${NS}leiaute_indisponivel`), 'importacao');

    expect(recusa.recarregarCatalogo).toBe(true);
  });
});

describe('explicarRecusa no envio', () => {
  it('edição sem inscritos é aviso, não erro', () => {
    const recusa = explicarRecusa(problema(422, `${NS}edicao_sem_inscritos`), 'envio');

    expect(recusa.nivel).toBe('warning');
  });

  it('falha de servidor manda conferir o histórico de envios, que registra cada geração', () => {
    const recusa = explicarRecusa(problema(502, 'x'), 'envio');

    expect(recusa.orientacao).toContain('histórico de envios');
    expect(recusa.explicacao).toBe('Título do servidor');
  });

  it('falha incerta ao abrir lote mostra a causa sem orientação genérica', () => {
    const recusa = explicarRecusa(problema(500, 'uniplus.erro.interno'), 'lote');

    expect(recusa.titulo).toBe('Não foi possível concluir a operação.');
    expect(recusa.explicacao).toBe('Título do servidor');
    expect(recusa.orientacao).toBe('');
  });

  it('403 chega como falta de permissão', () => {
    const recusa = explicarRecusa(problema(403, 'uniplus.auth.forbidden'), 'envio');

    expect(recusa.explicacao).toBe('Título do servidor');
  });

  it('não aplica à geração os limites de arquivo da importação', () => {
    const recusa = explicarRecusa(problema(413, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE), 'envio');

    expect(recusa.titulo).toBe('Não foi possível gerar o arquivo de envio.');
    expect(recusa.explicacao).toBe(
      new ProblemI18nService().resolve(problema(413, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE))
        .title,
    );
  });
});

describe('referência ao suporte da recusa', () => {
  it('falha de servidor traz o código e o identificador que a resposta enviou', () => {
    const recusa = explicarRecusa(problema(500, 'uniplus.erro.interno'), 'importacao');

    expect(recusa.referencia).toEqual({
      origem: 'servidor',
      codigoDoErro: 'uniplus.erro.interno',
      identificadorDoPedido: ID,
    });
  });

  it('leva a página da recusa ao alerta', () => {
    const codigo = `${NS}arquivo_vazio`;
    const pagina = `https://api.exemplo.test/erros/${codigo}`;
    const recusa = explicarRecusa(problema(422, codigo, { type: pagina }), 'importacao');

    expect(recusa.pagina).toBe(pagina);
  });

  it('sem resposta da API não há o que levar ao suporte', () => {
    const recusa = explicarRecusa(
      problema(0, CLIENT_PROBLEM_CODES.NETWORK_ERROR, { traceId: '' }),
      'importacao',
    );

    expect(recusa.referencia).toBeNull();
    expect(recusa.pagina).toBeNull();
  });

  it('identificador fora do formato da API não vai ao suporte', () => {
    const recusa = explicarRecusa(
      problema(422, `${NS}arquivo_vazio`, { traceId: 'trace-1' }),
      'importacao',
    );

    expect(recusa.referencia).toEqual({
      origem: 'servidor',
      codigoDoErro: `${NS}arquivo_vazio`,
      identificadorDoPedido: null,
    });
  });

  it('sem código nem identificador no formato, a referência não existe', () => {
    const recusa = explicarRecusa(problema(422, 'Código Inválido', { traceId: '' }), 'envio');

    expect(recusa.referencia).toBeNull();
  });

  it('cada recusa traz o código e o identificador nos três usos', () => {
    for (const contexto of ['envio', 'importacao', 'lote'] as const) {
      const recusa = explicarRecusa(problema(422, `${NS}lote_nao_encontrado`), contexto);

      expect(recusa.referencia).toEqual({
        origem: 'servidor',
        codigoDoErro: `${NS}lote_nao_encontrado`,
        identificadorDoPedido: ID,
      });
    }
  });
});

describe('explicarRecusa na decisão', () => {
  it.each([
    [
      'escolha_repetida',
      'Para trocar a decisão, escolha outra linha ou escreva outra justificativa.',
      true,
    ],
    [
      'conflito_de_importacao_que_nao_vale',
      'Este conflito é de uma importação que já não vale para a inscrição. Abra a importação vigente.',
      true,
    ],
    ['linha_fora_do_conflito', 'Escolha uma das linhas mostradas para este curso.', true],
    ['linha_eliminada_no_curso', 'Escolha outra linha: esta não concorre neste curso.', true],
    ['conflito_nao_encontrado', 'Releia a lista de conflitos da importação.', true],
    [
      'justificativa_da_escolha_invalida',
      'Escreva a justificativa, com até 500 caracteres.',
      false,
    ],
    [
      'fora_do_periodo_da_fase',
      'A decisão só pode ser trocada enquanto o período da fase estiver aberto.',
      true,
    ],
  ])('%s orienta a decisão e indica se é preciso reler', (codigo, orientacao, reler) => {
    const pagina = `https://api.exemplo.test/erros/${NS}${codigo}`;
    const recusa = explicarRecusa(problema(422, `${NS}${codigo}`, { type: pagina }), 'decisao');

    expect(recusa.titulo).toBe('Não foi possível registrar a decisão.');
    expect(recusa.explicacao).toBe('Título do servidor');
    expect(recusa.orientacao).toBe(orientacao);
    expect(recusa.relerConflitos).toBe(reler);
    expect(recusa.pagina).toBe(pagina);
  });

  it('sem resposta orienta a conferir a decisão antes de tentar novamente', () => {
    const recusa = explicarRecusa(problema(0, CLIENT_PROBLEM_CODES.NETWORK_ERROR), 'decisao');

    expect(recusa.titulo).toBe('Sem resposta do servidor');
    expect(recusa.orientacao).toContain('Releia a lista de conflitos');
    expect(recusa.relerConflitos).toBe(false);
    expect(recusa.pagina).toBeNull();
  });
});

describe('título da recusa sem resposta', () => {
  const semResposta = problema(0, CLIENT_PROBLEM_CODES.NETWORK_ERROR);

  it.each(['envio', 'importacao', 'decisao'] as const)(
    'no envio (%s), não afirma a falha',
    (contexto) => {
      expect(explicarRecusa(semResposta, contexto).titulo).toBe('Sem resposta do servidor');
    },
  );

  it.each(['parte', 'lote'] as const)('na consulta (%s), mantém o título', (contexto) => {
    expect(explicarRecusa(semResposta, contexto).titulo).toBe(
      'Não foi possível concluir a operação.',
    );
  });

  it('com resposta de erro do servidor, mantém o título', () => {
    expect(explicarRecusa(problema(500, 'uniplus.internal'), 'envio').titulo).toBe(
      'Não foi possível concluir a operação.',
    );
  });
});

describe('pedido não enviado', () => {
  const barrado = pedidoNaoEnviado();

  it.each(['envio', 'parte', 'importacao', 'lote', 'decisao'] as const)(
    'em %s, diz que nada foi gravado e manda repetir',
    (contexto) => {
      const recusa = explicarRecusa(barrado, contexto);
      expect(recusa.explicacao).toBe(MENSAGEM_PEDIDO_NAO_ENVIADO);
      expect(recusa.orientacao).toBe('Nada foi gravado no servidor. Tente de novo.');
      expect(recusa.nivel).toBe('danger');
      expect(recusa.referencia).toBeNull();
    },
  );
});
