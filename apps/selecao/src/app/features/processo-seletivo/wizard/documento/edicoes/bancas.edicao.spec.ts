import { describe, expect, it } from 'vitest';
import { ModoDaDeliberacao, type DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { bancaParaDocumento, bancaParaModelo } from '../adaptadores/banca.adaptador';
import { reservasComAsChavesDe } from '../chaves-tomadas';
import { documentoSemNada } from '../exemplos.testing';
import { versoesDiferentes } from '../../shared/comparacao-de-versoes-do-processo';
import { comCampo } from './secao-do-documento';
import {
  alterarBanca,
  alterarParametrosDoRecursoDaEtapa,
  alterarParametrosDoRecursoDaFase,
  incluirBanca,
  removerBanca,
} from './bancas.edicao';

const BANCA = {
  chave: 'banca-1',
  tipoBancaCodigo: 'TIPO',
  campoFuturo: { valor: 7 },
  regraDeDeliberacao: {
    modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
    integrantes: 3,
    futuro: 'conservar',
  },
};
const RECURSO_FASE = { prazoValor: 2, futuro: 'fase' };
const RECURSO_ETAPA = { prazoValor: 3, futuro: 'etapa' };
const FASE = { tipo: 'fase', chave: 'fase' } as const;
const ETAPA = { tipo: 'etapa', chave: 'etapa' } as const;
function documento(): DocumentoDaConfiguracao {
  return {
    ...documentoSemNada(),
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseCodigo: 'TIPO',
          noMesmoMomentoDaAnterior: false,
          bancasRequeridas: [BANCA],
          regraRecurso: RECURSO_FASE,
        },
      ],
    },
    etapas: [{ chave: 'etapa', bancas: [BANCA], recursos: [RECURSO_ETAPA] }],
  };
}

function bancasDoLugar(documento: DocumentoDaConfiguracao, lugar: typeof FASE | typeof ETAPA) {
  return lugar.tipo === 'fase'
    ? documento.cronograma?.fases?.[0].bancasRequeridas
    : documento.etapas?.[0].bancas;
}

describe('bancas no documento', () => {
  it('faz ida e volta sem apagar campos desconhecidos da banca e da regra', () => {
    const modelo = bancaParaModelo(BANCA);
    expect(bancaParaDocumento(BANCA, modelo)).toEqual(BANCA);
    if (modelo.regraDeDeliberacao === null) throw new Error('Regra ausente');
    const alterada = bancaParaDocumento(BANCA, {
      ...modelo,
      regraDeDeliberacao: { ...modelo.regraDeDeliberacao, integrantes: '5' },
    });
    expect(alterada).toEqual({
      ...BANCA,
      regraDeDeliberacao: { ...BANCA.regraDeDeliberacao, integrantes: 5 },
    });
    expect(bancaParaDocumento(alterada, modelo)).toEqual(BANCA);
  });

  it.each([FASE, ETAPA])(
    'inclui, altera, remove e nao altera o documento recebido: $tipo',
    (lugar) => {
      const original = documento();
      const copia = structuredClone(original);
      let reservas = { original, criadas: [] as readonly string[] };
      const incluido = incluirBanca(original, lugar, 'OUTRA', reservas);
      reservas = reservasComAsChavesDe(reservas, incluido);
      const lista = bancasDoLugar(incluido, lugar);
      const chave = lista?.[1].chave ?? '';
      const editado = alterarBanca(incluido, lugar, chave, (banca) => ({
        ...banca,
        tipoBancaCodigo: 'NOVO',
      }));
      const removido = removerBanca(editado, lugar, chave);
      expect(versoesDiferentes(original, removido)).toBe(false);
      const outro = incluirBanca(removido, lugar, 'OUTRA', reservas);
      const novaLista = bancasDoLugar(outro, lugar);
      expect(novaLista?.[1].chave).not.toBe(chave);
      expect(original).toEqual(copia);
    },
  );

  it('desfaz a alteracao de banca e preserva os campos nao conhecidos', () => {
    const original = documento();
    const mudou = alterarBanca(original, FASE, BANCA.chave, (banca) =>
      bancaParaDocumento(banca, { ...bancaParaModelo(banca), tipoBancaId: 'OUTRO' }),
    );
    expect(versoesDiferentes(original, mudou)).toBe(true);
    const desfez = alterarBanca(mudou, FASE, BANCA.chave, (banca) =>
      bancaParaDocumento(banca, { ...bancaParaModelo(banca), tipoBancaId: 'TIPO' }),
    );
    expect(versoesDiferentes(original, desfez)).toBe(false);
    expect(desfez.cronograma?.fases?.[0].bancasRequeridas?.[0]).toEqual(BANCA);
  });

  it('edita os parametros existentes e permite desfazer sem mutacao', () => {
    const original = documento();
    const copia = structuredClone(original);
    const fase = alterarParametrosDoRecursoDaFase(original, 'fase', (recurso) =>
      comCampo(recurso, 'prazoValor', 8),
    );
    const etapa = alterarParametrosDoRecursoDaEtapa(fase, 'etapa', 0, (recurso) =>
      comCampo(recurso, 'prazoValor', 9),
    );
    expect(etapa.cronograma?.fases?.[0].regraRecurso).toEqual({ prazoValor: 8, futuro: 'fase' });
    expect(etapa.etapas?.[0].recursos?.[0]).toEqual({ prazoValor: 9, futuro: 'etapa' });
    const desfezFase = alterarParametrosDoRecursoDaFase(etapa, 'fase', (recurso) =>
      comCampo(recurso, 'prazoValor', 2),
    );
    const desfez = alterarParametrosDoRecursoDaEtapa(desfezFase, 'etapa', 0, (recurso) =>
      comCampo(recurso, 'prazoValor', 3),
    );
    expect(versoesDiferentes(original, desfez)).toBe(false);
    expect(original).toEqual(copia);
  });
});
