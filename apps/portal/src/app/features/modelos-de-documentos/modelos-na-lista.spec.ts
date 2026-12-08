import type { ModeloPublicoDto } from '@uniplus/shared-data/configuracao';
import { filtrarPorNomeOuTipo, prepararModelosParaALista } from './modelos-na-lista';

const modelo: ModeloPublicoDto = {
  nome: 'Declaração',
  descricao: null,
  tipoDeDocumento: 'Comprovação',
  codigoDoTipoDeDocumento: 'A',
  arquivos: ['PDF', 'DOCX', 'XLSX', 'ODT', 'ODS'].map((formato) => ({
    formato,
    tamanhoEmBytes: 836,
    endereco: '/arquivo',
  })),
};

describe('preparação dos modelos', () => {
  it('ordena DOCX e PDF antes dos demais formatos mantendo a ordem dos demais', () => {
    const [preparado] = prepararModelosParaALista([modelo]);
    expect(preparado.arquivos.map((arquivo) => arquivo.formato)).toEqual([
      'DOCX',
      'PDF',
      'XLSX',
      'ODT',
      'ODS',
    ]);
    expect(preparado.arquivos[0].tamanho).toBe('0,8 KB');
    expect(new Set(preparado.arquivos.map((arquivo) => arquivo.idDoTamanho)).size).toBe(5);
  });
  it('mantém um único formato disponível', () => {
    expect(
      prepararModelosParaALista([{ ...modelo, arquivos: [modelo.arquivos[0]] }])[0].arquivos,
    ).toHaveLength(1);
  });
  it('distingue nomes iguais pelo tipo de documento', () => {
    const lista = prepararModelosParaALista([modelo, { ...modelo, tipoDeDocumento: 'Outro' }]);
    expect(lista.map((item) => item.complementoDoLink)).toEqual([
      '— Declaração — Comprovação',
      '— Declaração — Outro',
    ]);
  });
  it('filtra por nome ou tipo sem diferenciar acentos e maiúsculas', () => {
    const lista = prepararModelosParaALista([modelo]);
    expect(filtrarPorNomeOuTipo(lista, 'DECLARACAO')).toEqual(lista);
    expect(filtrarPorNomeOuTipo(lista, 'comprovacao')).toEqual(lista);
    expect(filtrarPorNomeOuTipo(lista, 'inexistente')).toEqual([]);
  });
  it('preserva a ordem dos modelos após filtrar', () => {
    const lista = prepararModelosParaALista([modelo, { ...modelo, nome: 'Ação' }]);
    expect(filtrarPorNomeOuTipo(lista, 'comprovacao').map((item) => item.nome)).toEqual([
      'Declaração',
      'Ação',
    ]);
  });
});
