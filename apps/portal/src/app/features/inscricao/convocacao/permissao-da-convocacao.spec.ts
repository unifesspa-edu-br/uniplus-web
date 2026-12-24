import { describe, expect, it } from 'vitest';
import { PermissaoDeEdicao } from '@uniplus/shared-inscricao/formulario';

import { formularioCarregado } from '../formulario/formularios-da-inscricao';
import type { EdicaoDoFormulario } from '../formulario/tipos-das-edicoes-nao-salvas';
import { ABERTO, ENCERRADO } from './convocacao.testing';
import { abertoComFamilia } from './formulario-da-convocacao.page.testing';
import { edicaoPermitida, restricaoDaConvocacao } from './permissao-da-convocacao';

const PESSOA = { ocorrenciaId: 'dois', rotulo: 'Maria' };
const ITENS = [
  { nome: 'Escola', dado: { codigo: 'ESCOLA' } },
  { nome: 'Renda', dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' }, pessoa: PESSOA },
  { nome: 'Contracheque', documento: { exigenciaId: 'e1' }, pessoa: PESSOA },
  { nome: 'Histórico escolar', documento: { exigenciaId: 'e2' } },
];
const EM_ANALISE = { codigo: 'uniplus.selecao.um', mensagem: 'O seu cadastro está em análise.' };

describe('restricaoDaConvocacao', () => {
  it.each([
    ['a API não publica os campos', ABERTO],
    ['o envio é aceito e a lista vem vazia', { ...ABERTO, aceitaEnvio: true, itensLiberados: [] }],
  ])('é nula quando %s', (_, resumo) => {
    expect(restricaoDaConvocacao(resumo)).toBeNull();
  });

  it('endereça cada item pedido como o formulário o endereça', () => {
    const restricao = restricaoDaConvocacao({ ...ABERTO, itensLiberados: ITENS });

    expect(restricao?.caso).toBe('so-os-pedidos');
    expect(restricao?.itens).toEqual([
      'ESCOLA',
      'FAMILIA.dois.RENDA',
      'documentos.e1.dois',
      'documentos.e2',
    ]);
  });

  it('diz o que foi pedido e de quem, sem repetir o nome', () => {
    const itensLiberados = [...ITENS.slice(0, 3), ITENS[0]];

    expect(restricaoDaConvocacao({ ...ABERTO, itensLiberados })?.motivo).toBe(
      'Seu cadastro está em análise. Agora só é possível mudar o que foi pedido: ' +
        'Escola, Renda (Maria), Contracheque (Maria).',
    );
  });

  it('com o envio não aceito, nada se muda, ainda que venham itens', () => {
    const resumo = {
      ...ABERTO,
      aceitaEnvio: false,
      impedimentosDoEnvio: [EM_ANALISE],
      itensLiberados: ITENS,
    };

    expect(restricaoDaConvocacao(resumo)).toEqual({
      caso: 'envio-nao-aceito',
      itens: [],
      motivo: EM_ANALISE.mensagem,
    });
  });

  it('fora do prazo, o motivo é a situação do envio', () => {
    const resumo = { ...ENCERRADO, aceitaEnvio: false, impedimentosDoEnvio: [EM_ANALISE] };

    expect(restricaoDaConvocacao(resumo)?.motivo).toContain(
      'Não é mais possível preencher nem enviar este formulário.',
    );
  });
});

describe('edicaoPermitida', () => {
  const anterior = formularioCarregado(abertoComFamilia(1).formulario, abertoComFamilia(1), null);
  const um = { id: 'um', respostas: { RENDA: 100 } };
  const dois = { id: 'dois', respostas: { RENDA: 200 } };
  const edicao = (ajustes: Partial<EdicaoDoFormulario>): EdicaoDoFormulario => ({
    anterior,
    respostas: {},
    grupos: {},
    termos: {},
    ...ajustes,
  });
  const permissao = new PermissaoDeEdicao(new Set(['ESCOLA', 'FAMILIA.dois.RENDA']), 'Motivo.');

  it('fica com as respostas pedidas e sem os termos', () => {
    const permitida = edicaoPermitida(
      edicao({
        respostas: {
          ESCOLA: { anterior: 'Antiga', valor: 'Nova' },
          DATA_NASCIMENTO: { anterior: '1970-02-02', valor: '1980-01-01' },
        },
        termos: { VERACIDADE: { anterior: true, valor: false } },
      }),
      permissao,
    );

    expect(Object.keys(permitida.respostas)).toEqual(['ESCOLA']);
    expect(permitida.termos).toEqual({});
  });

  it('no grupo, ninguém entra nem sai, e só muda o dado pedido daquela pessoa', () => {
    const permitida = edicaoPermitida(
      edicao({
        grupos: {
          FAMILIA: [
            { anterior: um, valor: { id: 'um', respostas: { RENDA: 111 } } },
            { anterior: dois, valor: { id: 'dois', respostas: { RENDA: 222 } } },
            { anterior: undefined, valor: { id: 'tres', respostas: { RENDA: 3 } } },
            { anterior: um, valor: undefined },
          ],
        },
      }),
      permissao,
    );

    expect(permitida.grupos).toEqual({
      FAMILIA: [{ anterior: dois, valor: { id: 'dois', respostas: { RENDA: 222 } } }],
    });
  });

  it('a resposta pedida que a pessoa apagou continua apagada', () => {
    const permitida = edicaoPermitida(
      edicao({ grupos: { FAMILIA: [{ anterior: dois, valor: { id: 'dois', respostas: {} } }] } }),
      permissao,
    );

    expect(permitida.grupos['FAMILIA']?.[0].valor?.respostas).toEqual({});
  });

  it('o grupo sem mudança pedida sai da edição', () => {
    const permitida = edicaoPermitida(
      edicao({
        grupos: { FAMILIA: [{ anterior: um, valor: { id: 'um', respostas: { RENDA: 1 } } }] },
      }),
      permissao,
    );

    expect(permitida.grupos).toEqual({});
  });
});
