import { describe, expect, it } from 'vitest';
import { documentoJuntado, type IntegranteDoItem } from './documento-na-lista';
import { documento } from './documentos-avaliados.testing';

describe('situação do documento de integrantes', () => {
  it('mantém a situação pendente nas duas ordens', () => {
    const documentoAtendido = documento('Identidade', { situacao: 'SATISFEITA' });
    const documentoPendente = documento('Identidade');
    expect(
      documentoJuntado('id', documentoAtendido, undefined, [pendente, atendido]).situacao,
    ).toBe('Pendente');
    expect(
      documentoJuntado('id', documentoPendente, undefined, [atendido, pendente]).situacao,
    ).toBe('Pendente');
  });

  const atendido: IntegranteDoItem = {
    acoes: { podeEnviarArquivo: true },
    titulo: 'Integrante 2',
    ocorrenciaId: '2',
    exigido: true,
    atendido: true,
    rotuloDaSituacao: 'Satisfeita',
    varianteDaSituacao: 'success',
  };
  const pendente: IntegranteDoItem = {
    ...atendido,
    titulo: 'Integrante 1',
    ocorrenciaId: '1',
    atendido: false,
    rotuloDaSituacao: 'Pendente',
    varianteDaSituacao: 'warning',
  };
  const juntado = (...integrantes: IntegranteDoItem[]) =>
    documentoJuntado('id', documento('Identidade'), undefined, integrantes);

  it('a cor segue quem ainda tem o que enviar', () => {
    expect(juntado(atendido, pendente).varianteDaSituacao).toBe('warning');
    expect(juntado(atendido).varianteDaSituacao).toBe('success');
  });

  const dispensado: IntegranteDoItem = {
    ...pendente,
    titulo: 'Integrante 3',
    ocorrenciaId: '3',
    rotuloDaSituacao: 'Não é preciso enviar',
    varianteDaSituacao: 'neutral',
  };

  it.each([
    ['antes', [dispensado, pendente]],
    ['depois', [pendente, dispensado]],
  ])('texto e cor vêm de quem está em alerta, com o dispensado %s', (_, integrantes) => {
    const { situacao, varianteDaSituacao } = juntado(...integrantes);

    expect([situacao, varianteDaSituacao]).toEqual(['Pendente', 'warning']);
  });

  const semPedido = (base: IntegranteDoItem, rotuloDaSituacao: string): IntegranteDoItem => ({
    ...base,
    exigido: false,
    rotuloDaSituacao,
  });

  it('sem pedido de ninguém, diz a situação comum, que o título não traz', () => {
    const documentoDeTodos = juntado(
      semPedido(pendente, 'Pode ser exigido'),
      semPedido(atendido, 'Pode ser exigido'),
    );

    expect(documentoDeTodos.situacao).toBe('Pode ser exigido');
    expect(documentoDeTodos.rotulo).not.toContain('Pode ser exigido');
  });

  it('sem pedido de ninguém e com situações diferentes, só o título as diz', () => {
    const documentoDeTodos = juntado(
      semPedido(pendente, 'Pode ser exigido'),
      semPedido(atendido, 'Não exigido'),
    );

    expect(documentoDeTodos.situacao).toBeNull();
    expect(documentoDeTodos.rotulo).toContain('Pode ser exigido do Integrante 1');
    expect(documentoDeTodos.rotulo).toContain('Não exigido do Integrante 2');
  });

  it('só diz a situação pessoa a pessoa quando pede o documento de mais de uma', () => {
    expect(juntado(atendido, pendente).situacaoPorPessoa).toBe(true);
    expect(juntado(atendido, { ...pendente, exigido: false }).situacaoPorPessoa).toBe(false);
  });
});
