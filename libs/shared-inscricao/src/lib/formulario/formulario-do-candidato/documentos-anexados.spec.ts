import { describe, expect, it } from 'vitest';

import { arquivosAnexados, documentosAnexadosPorOcorrencia } from './documentos-anexados';
import { type ArquivosNestaPagina, arquivosEmDia } from './documentos-em-dia';
import type { ArquivoEnviado, SituacaoDoArquivo } from './envio-de-documentos';
import { CONFIRMADO } from './envio-do-documento.testing';

function arquivo(
  chave: string,
  situacao: SituacaoDoArquivo = 'VERIFICADO',
  outros: Partial<ArquivoEnviado> = {},
): ArquivoEnviado {
  return { ...CONFIRMADO, arquivoId: `${chave}-${situacao}`, chave, situacao, ...outros };
}

const envioCom = (...confirmados: ArquivoEnviado[]): ArquivosNestaPagina => ({
  confirmados,
  porConsiderar: new Map(confirmados.map((a) => [a.arquivoId, { tipo: 'CONFIRMADO' }])),
});

const contagem = (
  avaliados: readonly ArquivoEnviado[],
  envio = envioCom(),
): Record<string, number> =>
  Object.fromEntries(documentosAnexadosPorOcorrencia(arquivosEmDia(avaliados, envio)));

describe('documentos anexados de cada pessoa da lista', () => {
  it('conta cada documento uma vez, qualquer que seja o número de arquivos', () => {
    const avaliados = [
      arquivo('identidade:marina', 'VERIFICADO', { arquivoId: 'frente' }),
      arquivo('identidade:marina', 'VERIFICADO', { arquivoId: 'verso' }),
      arquivo('renda:marina', 'EM_VERIFICACAO'),
      arquivo('renda:caio', 'PENDENTE'),
    ];

    expect(contagem(avaliados)).toEqual({ marina: 2, caio: 1 });
  });

  it.each(['RECUSADO', 'REENVIO_NECESSARIO', 'SUBSTITUIDO', 'RETIRADO'] as const)(
    'não conta o arquivo na situação %s',
    (situacao) => {
      expect(contagem([arquivo('renda:marina', situacao)])).toEqual({});
    },
  );

  it('não conta o arquivo retirado na correção ainda não enviada', () => {
    const retirado = arquivo('renda:marina', 'VERIFICADO', { retiradoNaCorrecaoPendente: true });

    expect(contagem([retirado])).toEqual({});
  });

  it('não conta o documento que não é de uma pessoa da lista', () => {
    expect(contagem([arquivo('laudo:')])).toEqual({});
  });

  it('conta o que o envio confirmou e a avaliação ainda não trouxe', () => {
    const envio = envioCom(arquivo('renda:marina', 'EM_VERIFICACAO'));

    expect(contagem([], envio)).toEqual({ marina: 1 });
  });

  it('a avaliação que ainda dá por pendente o arquivo já confirmado não o desfaz', () => {
    const confirmado = arquivo('renda:marina', 'EM_VERIFICACAO', { arquivoId: 'renda' });
    const pendente = arquivo('renda:marina', 'PENDENTE', { arquivoId: 'renda' });

    const [anexado] = arquivosAnexados(arquivosEmDia([pendente], envioCom(confirmado)));

    expect(anexado.situacao).toBe('EM_VERIFICACAO');
  });

  it('vale a situação que a avaliação traz sobre a que o envio guardou', () => {
    const confirmado = arquivo('renda:marina', 'EM_VERIFICACAO', { arquivoId: 'renda' });
    const recusado = arquivo('renda:marina', 'RECUSADO', { arquivoId: 'renda' });

    expect(contagem([recusado], envioCom(confirmado))).toEqual({});
  });
});
