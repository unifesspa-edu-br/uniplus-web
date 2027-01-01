import { fornecerVocabularioDeTiposDeDecisao } from '@uniplus/shared-data/configuracao';
import { fornecerSubclassificacoesDosMotivos } from '@uniplus/shared-data/selecao';

import { CatalogoDasConsequenciasDeIndeferimento } from './catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasEscolhasDaValidade } from './catalogo-das-escolhas-da-validade.service';
import { CatalogoDasEscolhasDoPrazoDeEmissao } from './catalogo-das-escolhas-do-prazo-de-emissao.service';
import { CatalogoDasUnidadesDoPrazoDeEmissao } from './catalogo-das-unidades-do-prazo-de-emissao.service';
import { CatalogoDosEfeitosNaAnaliseDoDocumento } from './catalogo-dos-efeitos-na-analise-do-documento.service';
import { CatalogoDosFormatosPermitidos } from './catalogo-dos-formatos-permitidos.service';
import { CatalogoDosTiposDaDataDeReferencia } from './catalogo-dos-tipos-da-data-de-referencia.service';
import { CatalogoDasOpcoesDoRecurso } from './catalogo-das-opcoes-do-recurso.service';
import { CatalogoDeAtos } from './catalogo-de-atos.service';
import { CatalogoDeBancas } from './catalogo-de-bancas.service';
import { CatalogoDeDocumentos } from './catalogo-de-documentos.service';
import { CatalogoDeFases } from './catalogo-de-fases.service';
import { CatalogoDeDados } from './catalogo-de-dados.service';
import { CatalogoDeMotivos } from './catalogo-de-motivos.service';
import { CatalogoDeRegras } from './catalogo-de-regras.service';
import { CatalogoDeTiposDeEtapa } from './catalogo-de-tipos-de-etapa.service';
import { CatalogoDeUnidadesDoCadastro } from './catalogo-de-unidades-do-cadastro.service';
import { SituacaoDosCatalogosDoCronograma } from './situacao-dos-catalogos-do-cronograma.service';

/**
 * Os provedores dos catálogos que o cronograma e a configuração de cada fase leem, na página do
 * wizard. O vocabulário de tipos de decisão vive a visita ao processo e termina com a página.
 */
export const CATALOGOS_DO_CRONOGRAMA = [
  CatalogoDasOpcoesDoRecurso,
  CatalogoDasConsequenciasDeIndeferimento,
  CatalogoDeAtos,
  CatalogoDeBancas,
  CatalogoDeDocumentos,
  CatalogoDeFases,
  CatalogoDeDados,
  CatalogoDeMotivos,
  CatalogoDeRegras,
  CatalogoDeTiposDeEtapa,
  CatalogoDeUnidadesDoCadastro,
  CatalogoDasEscolhasDaValidade,
  CatalogoDasEscolhasDoPrazoDeEmissao,
  CatalogoDasUnidadesDoPrazoDeEmissao,
  CatalogoDosEfeitosNaAnaliseDoDocumento,
  CatalogoDosFormatosPermitidos,
  CatalogoDosTiposDaDataDeReferencia,
  SituacaoDosCatalogosDoCronograma,
  fornecerVocabularioDeTiposDeDecisao(),
  fornecerSubclassificacoesDosMotivos(),
];
