import { describe, expect, it } from 'vitest';
import {
  ehCodigoDoUniplus,
  textoDoServidorPodeSerExibido,
  tituloDaFalhaParaExibir,
} from './erro-do-uniplus';
import { MENSAGEM_SEM_RESPOSTA } from './mensagem-sem-resposta';
import { CODIGO_PEDIDO_NAO_ENVIADO, MENSAGEM_PEDIDO_NAO_ENVIADO } from './pedido-nao-enviado';

describe('erro do Uni+', () => {
  it.each(['uniplus.validacao', 'uniplus.selecao.campo_invalido'])('aceita %s', (codigo) => {
    expect(ehCodigoDoUniplus(codigo)).toBe(true);
  });
  it.each([
    '',
    'uniplus',
    'outro.erro',
    'uniplus.client.erro',
    'uniplus.Client.erro',
    'uniplus.erro2',
    'uniplus..erro',
    'uniplus.erro ',
  ])('rejeita %s', (codigo) => {
    expect(ehCodigoDoUniplus(codigo)).toBe(false);
  });
  it.each([
    [{ code: 'uniplus.validacao', title: ' Título ' }, true, ' Título '],
    [{ code: 'uniplus.validacao', title: '  ' }, false, MENSAGEM_SEM_RESPOSTA],
    [{ code: 'uniplus.client.erro', title: 'Título' }, false, MENSAGEM_SEM_RESPOSTA],
    [{ code: CODIGO_PEDIDO_NAO_ENVIADO, title: 'Sem título' }, false, MENSAGEM_PEDIDO_NAO_ENVIADO],
  ])('escolhe o texto para %o', (problema, permitido, titulo) => {
    expect(textoDoServidorPodeSerExibido(problema)).toBe(permitido);
    expect(tituloDaFalhaParaExibir(problema)).toBe(titulo);
  });
});
