import { describe, expect, it } from 'vitest';
import type { ExigenciaDeDocumento } from '../../processo-seletivo.models';
import { baseLegalNova } from '../../shared/exigencias/exigencias-documentais';
import { regraDoRascunho } from '../../shared/exigencias/exigencias.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

const SEM_NORMA = {
  chave: null,
  tipoDocumentoId: '01960000-0000-7000-0000-0000000000d1',
  tipoDocumentoNome: 'Documento de identidade',
  etapaChave: null,
  formularioCodigo: null,
  exigenciaDeEnvioChave: null,
  aplicabilidade: 'GERAL',
  obrigatorio: true,
  consequenciaIndeferimento: '',
  prazoDeEmissao: null,
  validade: null,
  formatosPermitidos: { tipo: 'qualquer' } as const,
  tamanhoMaximoBytes: null,
  condicoes: [],
  basesLegais: [],
};

const exigenciaNa = (faseCodigo: string): ExigenciaDeDocumento => ({ ...SEM_NORMA, faseCodigo });

describe('CronogramaPassoComponent: norma pendente localizada', () => {
  let conferencia: ContextoDoCronograma['conferencia'];
  let store: ContextoDoCronograma['store'];
  let detectar: ContextoDoCronograma['detectar'];
  let comFases: ContextoDoCronograma['comFases'];

  usarCronograma((tela) => {
    ({ conferencia, store, detectar, comFases } = tela);
  });

  function declarar(...exigencias: readonly ExigenciaDeDocumento[]): string {
    comFases(ID_INSCRICAO, ID_AVALIACAO);
    store.patchSection('documentos', {
      emTodasAsFases: [],
      regrasDeComprovacao: exigencias.map((documento) =>
        regraDoRascunho({ forma: 'DOCUMENTO', documento }),
      ),
    });
    detectar();
    return (conferencia.validar().messages ?? [])
      .filter((mensagem) => mensagem.includes('norma'))
      .join(' | ');
  }

  it('distingue o mesmo documento em fases diferentes pelo nome da fase', () => {
    const mensagem = declarar(exigenciaNa('COLETA_INSCRICAO'), exigenciaNa('AVALIACAO'));

    expect(mensagem).toContain('"Documento de identidade" da fase "Inscrição"');
    expect(mensagem).toContain('"Documento de identidade" da fase "Avaliação"');
    expect(mensagem).not.toContain('º de');
  });

  it('distingue o mesmo documento na mesma fase pela posição que a lista da fase mostra', () => {
    const mensagem = declarar(exigenciaNa('AVALIACAO'), exigenciaNa('AVALIACAO'));

    expect(mensagem).toContain('(1º de 2)" da fase "Avaliação"');
    expect(mensagem).toContain('(2º de 2)" da fase "Avaliação"');
  });

  it('conta também a exigência cuja norma já está resolvida', () => {
    const mensagem = declarar(
      { ...exigenciaNa('AVALIACAO'), basesLegais: [{ ...baseLegalNova(), referencia: 'Edital' }] },
      exigenciaNa('AVALIACAO'),
    );

    expect(mensagem).toContain('"Documento de identidade (2º de 2)" da fase "Avaliação"');
    expect(mensagem).not.toContain('1º de 2');
  });

  it('usa o texto legível quando o documento e a fase estão fora do catálogo', () => {
    const mensagem = declarar({
      ...exigenciaNa('FASE_DESCONHECIDA'),
      tipoDocumentoNome: undefined,
    });

    expect(mensagem).toContain('"Documento fora do cadastro ativo" da fase "fase não informada"');
    expect(mensagem).not.toContain(SEM_NORMA.tipoDocumentoId);
    expect(mensagem).not.toContain('FASE_DESCONHECIDA');
  });

  it('não traz dois itens com o mesmo texto', () => {
    const mensagem = declarar(
      exigenciaNa('COLETA_INSCRICAO'),
      exigenciaNa('AVALIACAO'),
      exigenciaNa('AVALIACAO'),
    );
    const itens = mensagem.split(': ')[1].replace(/\.$/, '').split('; ');

    expect(new Set(itens).size).toBe(itens.length);
  });
});
