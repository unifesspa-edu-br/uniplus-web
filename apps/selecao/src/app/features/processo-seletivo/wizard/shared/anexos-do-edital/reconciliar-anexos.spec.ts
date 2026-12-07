import { describe, expect, it } from 'vitest';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import {
  anexoNaoGuardado,
  aplicarRespostaDaLista,
  mesmaListaGuardada,
  pedidoDaListaDeAnexos,
  reconciliarAnexos,
} from './reconciliar-anexos';

function recebido(id: string): AnexoDoEditalDto {
  return {
    documentoId: id,
    nome: `${id}.pdf`,
    ordem: 1,
    nomeArquivo: `${id}.pdf`,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}

function local(id: string): AnexoDoEdital {
  return {
    id,
    nome: id,
    nomeArquivo: `${id}.pdf`,
    fase: 'enviando',
    progress: 10,
    envioEmAberto: true,
  };
}

describe('reconciliarAnexos', () => {
  it('usa a ordem do servidor e acrescenta os envios locais', () => {
    const resultado = reconciliarAnexos([recebido('b'), recebido('a')], [local('c')], []);
    expect(resultado.map((item) => item.id)).toEqual(['b', 'a', 'c']);
  });

  it('preserva a identidade e o nome ainda não guardado', () => {
    const anterior = { ...local('local'), documentoAPublicarId: 'a', noServidor: recebido('a') };
    const resultado = reconciliarAnexos([recebido('a')], [anterior], []);
    expect(resultado[0]).toMatchObject({
      id: 'local',
      nome: 'local',
      fase: 'confirmado',
      envioEmAberto: false,
    });
  });

  it('preserva o envio local enquanto o servidor o considera pendente', () => {
    const anexo = recebido('a');
    const pendente = {
      ...anexo,
      situacao: { codigo: StatusArquivoEnviadoCodigo.PENDENTE, rotulo: 'Pendente' },
    };
    const anterior = { ...local('local'), documentoAPublicarId: 'a', etag: 'etag' };
    const resultado = reconciliarAnexos([pendente], [anterior], []);
    expect(resultado[0]).toMatchObject({
      id: 'local',
      fase: 'enviando',
      progress: 10,
      etag: 'etag',
    });
  });

  it('remove itens que não estão no servidor e não têm envio em aberto', () => {
    expect(reconciliarAnexos([], [{ ...local('a'), envioEmAberto: false }], [])).toEqual([]);
  });
});

describe('conferência da lista guardada', () => {
  it('aplica o nome guardado sem perder outra digitação durante o pedido', () => {
    const anterior = reconciliarAnexos([recebido('a'), recebido('b')], [], []);
    const enviados = anterior.map((anexo) => ({ ...anexo, nome: `Novo ${anexo.id}` }));
    const atuais = [enviados[0], { ...enviados[1], nome: 'Digitado depois' }];
    const resposta = [
      { ...recebido('a'), nome: 'Novo a.pdf' },
      { ...recebido('b'), nome: 'Novo b.pdf' },
    ];
    const resultado = aplicarRespostaDaLista(resposta, atuais, enviados);
    expect(resultado.map((anexo) => anexo.nome)).toEqual(['Novo a.pdf', 'Digitado depois']);
    expect(resultado[1].noServidor?.nome).toBe('Novo b.pdf');
    const revertido = aplicarRespostaDaLista(resposta, [enviados[0], anterior[1]], enviados);
    expect(revertido[1].nome).toBe('b.pdf');
    expect(revertido[1].noServidor?.nome).toBe('Novo b.pdf');
  });

  it('conserva o motivo da recusa ao guardar o nome', () => {
    const recusado = {
      ...recebido('a'),
      situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
    };
    const atual = {
      ...reconciliarAnexos([recusado], [], [])[0],
      mensagem: 'Arquivo protegido.',
      nome: 'Novo',
    };
    expect(
      aplicarRespostaDaLista([{ ...recusado, nome: 'Novo' }], [atual], [atual])[0].mensagem,
    ).toBe('Arquivo protegido.');
  });

  it('inclui todos os itens no servidor no pedido, mesmo pendentes', () => {
    const pendente = recebido('b');
    const recebidos = [
      recebido('a'),
      {
        ...pendente,
        situacao: { codigo: StatusArquivoEnviadoCodigo.PENDENTE, rotulo: 'Pendente' },
      },
    ];
    const atuais = reconciliarAnexos(recebidos, [local('c')], []);
    expect(pedidoDaListaDeAnexos(atuais)).toEqual({
      anexos: [
        { documentoId: 'a', nome: 'a.pdf' },
        { documentoId: 'b', nome: 'b.pdf' },
      ],
    });
  });

  it('compara identificadores, ordem, nomes e situações', () => {
    const recebidos = [recebido('a'), recebido('b')];
    const atuais = reconciliarAnexos(recebidos, [], []);
    expect(mesmaListaGuardada(atuais, recebidos)).toBe(true);
    expect(mesmaListaGuardada(atuais, [...recebidos].reverse())).toBe(false);
    expect(mesmaListaGuardada([{ ...atuais[0], nome: 'Outro' }, atuais[1]], recebidos)).toBe(false);
    expect(mesmaListaGuardada(atuais, [recebidos[0]])).toBe(false);
    const alterado = {
      ...recebidos[0],
      situacao: { ...recebidos[0].situacao, codigo: StatusArquivoEnviadoCodigo.RECUSADO },
    };
    expect(mesmaListaGuardada(atuais, [alterado, recebidos[1]])).toBe(false);
  });

  it('identifica envio em aberto, ausência no servidor e nome alterado', () => {
    const guardado = reconciliarAnexos([recebido('a')], [], [])[0];
    expect(anexoNaoGuardado(guardado)).toBe(false);
    expect(anexoNaoGuardado({ ...guardado, nome: 'Outro' })).toBe(true);
    expect(anexoNaoGuardado({ ...guardado, envioEmAberto: true })).toBe(true);
    expect(anexoNaoGuardado(local('b'))).toBe(true);
  });
});
