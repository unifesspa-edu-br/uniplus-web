import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { nomeDoBloco } from './blocos-da-configuracao';
import { comOutroValor, nomeDoCaminho, type CampoDoContrato } from './documento-de-exemplo.testing';
import { partesQueMudam } from './partes-que-mudam';
import type { NomesDosCadastros } from './situacao-no-arquivo';
import { gruposDeCampos, publicados, temOCampo } from './todos-os-resumos.testing';

const nomes: NomesDosCadastros = {
  exigencia: () => 'Documento',
  banca: () => 'Banca',
  regra: ({ codigo, versao }) => `${codigo} ${versao}`,
  unidade: (codigo: string) => codigo,
  rotulos: new Map(),
};
const partes = (publicado: object, arquivo: object) =>
  partesQueMudam(publicado as DocumentoDaConfiguracao, arquivo as DocumentoDaConfiguracao, nomes);

/** As partes que a mudança de um campo do bloco pode citar. Os outros blocos só citam o próprio nome. */
const DO_BLOCO: Readonly<Record<string, readonly string[]>> = {
  cronograma: ['Fases', 'Bancas', 'Recurso', 'Cronograma'],
  etapas: ['Etapas', 'Bancas', 'Recurso'],
  documentosExigidos: ['Documentos exigidos', 'Regras de comprovação'],
  ordemDeRemanejamento: ['Preenchimento das vagas', 'Ordem de remanejamento'],
};

describe('partesQueMudam', () => {
  it('cita só os formulários quando entram outros e o de inscrição continua igual', () => {
    const inscricao = { codigo: 'INSCRICAO', titulo: 'Formulário de inscrição' };
    const recurso = { codigo: 'RECURSO', titulo: 'Recurso' };

    expect(partes({ formularios: [inscricao] }, { formularios: [inscricao, recurso] })).toEqual([
      'Formulários',
    ]);
  });

  it('cita as bancas e os motivos que entram com a etapa', () => {
    const fases = [{ chave: 'f', tipoFaseNome: 'Habilitação' }];
    const etapa = { chave: 'e', nome: 'Análise', faseChave: 'f', bancas: [{ chave: 'b' }] };
    const motivo = { codigo: 'M', etapaChave: 'e', tipoDeDecisaoCodigo: 'T' };
    const arquivo = { cronograma: { fases }, etapas: [etapa], motivosDeDecisao: [motivo] };

    expect(partes({ cronograma: { fases } }, arquivo)).toEqual([
      'Etapas',
      'Bancas',
      'Motivos de decisão',
    ]);
  });

  it('cita a fase em que só a data muda', () => {
    const com = (inicio: string) => ({ cronograma: { fases: [{ chave: 'f', inicio }] } });
    expect(partes(com('2027-01-01T03:00:00Z'), com('2027-01-02T03:00:00Z'))).toEqual(['Fases']);
  });

  it('não cita parte nenhuma quando nada muda', () => {
    for (const documento of publicados) expect(partes(documento, documento)).toEqual([]);
  });

  it.each(gruposDeCampos)(
    'cita a parte de cada campo de $bloco que muda, e nenhuma outra (grupo $grupo)',
    ({ bloco, campos }) => {
      const esperadas = DO_BLOCO[bloco] ?? [nomeDoBloco(bloco)];
      const errados = campos.flatMap((campo: CampoDoContrato) => {
        const documentos = publicados.filter(temOCampo(campo));
        const citadas = documentos.flatMap((item) => partes(item, comOutroValor(item, campo)));
        const certas = citadas.length > 0 && citadas.every((parte) => esperadas.includes(parte));
        return certas ? [] : [`${nomeDoCaminho(campo)}: ${citadas.join(', ')}`];
      });
      expect(errados).toEqual([]);
    },
  );
});
