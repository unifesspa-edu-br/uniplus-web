import { describe, expect, it } from 'vitest';

import {
  AVISO_DO_ENVIO_PENDENTE,
  MENSAGEM_SEM_RESPOSTA,
  ehTextoDeFaltaDeResposta,
  fraseDaFalhaDoEnvio,
  tituloDoAvisoDoEnvio,
} from './mensagem-sem-resposta';

const TITULO = 'Não foi possível salvar';

describe('ehTextoDeFaltaDeResposta', () => {
  it.each([
    ['o texto sozinho', MENSAGEM_SEM_RESPOSTA, true],
    ['o texto dentro de uma frase', `O campus não foi removido. ${MENSAGEM_SEM_RESPOSTA}`, true],
    ['a recusa da API', 'O código já existe.', false],
  ])('%s', (_caso, texto, esperado) => {
    expect(ehTextoDeFaltaDeResposta(texto)).toBe(esperado);
  });
});

describe('tituloDoAvisoDoEnvio', () => {
  it.each([
    ['só a falta de resposta', MENSAGEM_SEM_RESPOSTA, 'Sem resposta do servidor'],
    [
      'a falta de resposta seguida de orientação',
      `${MENSAGEM_SEM_RESPOSTA} Envie de novo.`,
      'Sem resposta do servidor',
    ],
    ['a recusa da API', 'O código já existe.', TITULO],
    ['só o aviso do envio pendente', AVISO_DO_ENVIO_PENDENTE, 'Envio sem confirmação'],
    [
      'uma lista só com o aviso do envio pendente',
      [AVISO_DO_ENVIO_PENDENTE],
      'Envio sem confirmação',
    ],
    [
      'a falta de resposta com o aviso do envio pendente, concatenados',
      `${MENSAGEM_SEM_RESPOSTA} ${AVISO_DO_ENVIO_PENDENTE}`,
      'Sem resposta do servidor',
    ],
    [
      'a falta de resposta com o aviso do envio pendente em lista',
      [MENSAGEM_SEM_RESPOSTA, AVISO_DO_ENVIO_PENDENTE],
      'Sem resposta do servidor',
    ],
    [
      'o pedido em processamento com o aviso do envio pendente',
      `A requisição anterior ainda está em processamento ${AVISO_DO_ENVIO_PENDENTE}`,
      TITULO,
    ],
    [
      'a recusa da API com o aviso do envio pendente',
      `O código já existe. ${AVISO_DO_ENVIO_PENDENTE}`,
      TITULO,
    ],
    ['uma lista com o aviso e uma recusa', [AVISO_DO_ENVIO_PENDENTE, 'Grupo recusado.'], TITULO],
    ['uma lista só com a falta de resposta', [MENSAGEM_SEM_RESPOSTA], 'Sem resposta do servidor'],
    [
      'uma lista com recusa junto da falta de resposta',
      ['Grupo recusado.', MENSAGEM_SEM_RESPOSTA],
      TITULO,
    ],
    ['uma lista vazia', [], TITULO],
    ['nenhum texto', null, TITULO],
  ])('%s', (_caso, texto, esperado) => {
    expect(tituloDoAvisoDoEnvio(texto, TITULO)).toBe(esperado);
  });
});

describe('fraseDaFalhaDoEnvio', () => {
  it('não afirma a falha quando só faltou a resposta, e diz de que item se trata', () => {
    expect(
      fraseDaFalhaDoEnvio(
        MENSAGEM_SEM_RESPOSTA,
        'Não foi possível remover o campus MAR',
        'campus MAR',
      ),
    ).toBe(`Sem resposta do servidor (campus MAR). ${MENSAGEM_SEM_RESPOSTA}`);
  });

  it('mantém a frase da recusa quando a API recusou', () => {
    expect(
      fraseDaFalhaDoEnvio('Campus em uso.', 'Não foi possível remover o campus MAR', 'campus MAR'),
    ).toBe('Não foi possível remover o campus MAR. Campus em uso.');
  });
});
