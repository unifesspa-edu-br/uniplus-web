import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { preliminaresComRecursoAberto } from './preliminares-com-recurso-aberto';
import { ciclo, consulta, produto } from './preliminares.testing';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        noMesmoMomentoDaAnterior: false,
      },
    ],
  },
  etapas: [{ chave: 'etapa', nome: 'Prova' }],
} as DocumentoDaConfiguracao;
const fase = ciclo;
const etapa = { ...ciclo, faseChave: null, etapaChave: 'etapa', atoCodigo: 'NOTA' };
describe('preliminares com recurso aberto', () => {
  it('omite itens sem ciclo e devolve vazio quando não há resultado aberto', () => {
    expect(preliminaresComRecursoAberto(consulta([produto()]), documento)).toEqual([]);
  });
  it('usa os nomes da versão base e preserva as duas chaves no resultado', () => {
    const itens = [
      produto({ tipoNome: 'Resultado', tipoCodigo: 'CODIGO', cicloNovoNaRetificacao: fase }),
      produto({ tipoNome: null, tipoCodigo: 'Nota', cicloNovoNaRetificacao: etapa }),
    ];
    expect(preliminaresComRecursoAberto(consulta(itens), documento)).toEqual([
      { ...fase, rotulo: 'Resultado — Fase Inscrição' },
      { ...etapa, rotulo: 'Nota — Etapa Prova' },
    ]);
  });
  it('ignora campo ausente e mantém os demais itens', () => {
    const ausente = produto();
    Reflect.deleteProperty(ausente, 'cicloNovoNaRetificacao');
    const valido = produto({ cicloNovoNaRetificacao: fase });
    expect(preliminaresComRecursoAberto(consulta([ausente, valido]), documento)).toEqual([
      { ...fase, rotulo: 'Resultado — Fase Inscrição' },
    ]);
  });
});
