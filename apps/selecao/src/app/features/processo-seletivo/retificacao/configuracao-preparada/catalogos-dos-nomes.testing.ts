import { HttpHeaders } from '@angular/common/http';
import type { Provider } from '@angular/core';
import { apiOk } from '@uniplus/shared-core/http';
import {
  CategoriasDocumentoApi,
  TiposBancaApi,
  TiposDeFaseApi,
  TiposDocumentoApi,
} from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import {
  OpcoesDoRecursoApi,
  RegrasCatalogoApi,
  VocabulariosDaComprovacaoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { CatalogoDeUnidadesDoCadastro } from '../../wizard/passos/cronograma/catalogos/catalogo-de-unidades-do-cadastro.service';
import { fornecerVocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.testing';

const resposta = (itens: readonly object[]) => () => of(apiOk(itens, 200, new HttpHeaders()));

const SEM_OPCOES_DO_RECURSO: Provider = {
  provide: OpcoesDoRecursoApi,
  useValue: {
    listarUnidadesDePrazo: resposta([]),
    listarEfeitosSuspensivos: resposta([]),
    listarQuemPodeRecorrer: resposta([]),
    listarGuardasDaVaga: resposta([]),
  },
};

type CadastrosComNome = Partial<
  Record<
    'fases' | 'bancas' | 'documentos' | 'regras' | 'consequencias' | 'unidades',
    readonly object[]
  >
>;

/** O catálogo devolve as regras do tipo pedido e, pela versão, a primeira que tem o código. */
function regrasDoCatalogo(regras: readonly object[]) {
  return {
    listar: ({ tipo }: { tipo?: string }) =>
      resposta(regras.filter((regra) => (regra as { tipo?: string }).tipo === tipo))(),
    obterVersao: (codigo: string) =>
      of(
        apiOk(
          regras.find((regra) => (regra as { codigo?: string }).codigo === codigo) ?? { codigo },
          200,
          new HttpHeaders(),
        ),
      ),
  };
}

/** Os cadastros que dão nome às partes do arquivo, já respondidos. */
export function catalogosDosNomes(cadastros: CadastrosComNome = {}): Provider[] {
  const { fases = [], bancas = [], documentos = [], unidades = [] } = cadastros;
  return [
    { provide: TiposDeFaseApi, useValue: { listar: resposta(fases) } },
    { provide: UnidadesApi, useValue: { listar: resposta(unidades) } },
    CatalogoDeUnidadesDoCadastro,
    { provide: TiposBancaApi, useValue: { listar: resposta(bancas) } },
    { provide: TiposDocumentoApi, useValue: { listar: resposta(documentos) } },
    { provide: CategoriasDocumentoApi, useValue: { listar: resposta([]) } },
    SEM_OPCOES_DO_RECURSO,
    ...opcoesDoResumo(cadastros),
  ];
}

function opcoesDoResumo({ regras = [], consequencias = [] }: CadastrosComNome): Provider[] {
  return [
    fornecerVocabulariosDaRegra(),
    {
      provide: VocabulariosDaComprovacaoApi,
      useValue: { listarConsequenciasDeIndeferimento: resposta(consequencias) },
    },
    { provide: RegrasCatalogoApi, useValue: regrasDoCatalogo(regras) },
  ];
}
