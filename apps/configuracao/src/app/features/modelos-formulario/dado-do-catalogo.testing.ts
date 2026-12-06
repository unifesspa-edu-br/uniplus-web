import {
  ClassificacaoDeProtecaoCodigo,
  EscopoDadoCodigo,
  HipoteseLegalTratamentoCodigo,
  OperadorCodigo,
  type DadoCandidatoView,
  type DadoDoCatalogoDto,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { DADO_SIM_OU_NAO, ORIGEM_DECLARADA, VALOR_UNICO } from './vocabulario-do-modelo.testing';

const DADO_BASE: Omit<DadoCandidatoView, 'id' | 'codigo' | 'nome' | 'binding'> = {
  descricao: 'Dado do candidato.',
  dominio: DADO_SIM_OU_NAO,
  origem: ORIGEM_DECLARADA,
  cardinalidade: VALOR_UNICO,
  valoresDominio: null,
  pontoResolucao: 'INSCRICAO',
  valoresDominioDeclarados: null,
  fonteValores: null,
  ativo: true,
  escopo: codigoComRotulo(EscopoDadoCodigo.CANDIDATO, 'Candidato'),
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.INTERNO, 'Interno'),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  finalidadeTratamento: 'Aplicar a regra do certame.',
  protecaoAprovada: true,
  dependencias: [],
};

/** Um dado como a leitura pública do catálogo o devolve: no envelope, com os operadores declarados. */
export const dado = (codigo: string): DadoDoCatalogoDto => ({
  dado: {
    ...DADO_BASE,
    id: codigo,
    codigo,
    nome: codigo,
    binding: `CAMPO_FORMULARIO:${codigo}`,
  },
  operadoresAdmitidos: [
    { codigo: OperadorCodigo.IGUAL, rotulo: 'é' },
    { codigo: OperadorCodigo.DIFERENTE, rotulo: 'não é' },
  ],
});
