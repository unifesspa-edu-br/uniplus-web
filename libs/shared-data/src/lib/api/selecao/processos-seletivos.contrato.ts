import {
  FundamentoIsencaoCodigo,
  FinalidadeDoDocumentoCodigo,
  ImpedimentoDoProdutoCodigo,
  SituacaoDoProdutoPrevistoCodigo,
} from './schema';
import type { components } from './schema';

export type CriarProcessoSeletivoCommand = components['schemas']['CriarProcessoSeletivoCommand'];
export type AndamentoFasesDto = components['schemas']['AndamentoFasesDto'];
export type IndicadoresDoProcessoDto = components['schemas']['IndicadoresDoProcessoDto'];
export type IndicadorDoProcessoDto = components['schemas']['IndicadorDoProcessoDto'];
export type DistribuicoesDoProcessoDto = components['schemas']['DistribuicoesDoProcessoDto'];
export type OpcaoDoDadoDto = components['schemas']['OpcaoDoDadoDto'];
export type OpcoesDoDadoDto = components['schemas']['OpcoesDoDadoDto'];
export type ProcessoSeletivoDto = Omit<
  components['schemas']['ProcessoSeletivoDto'],
  'opcoesDeCurso'
> & {
  readonly opcoesDeCurso: components['schemas']['ProcessoSeletivoDto']['opcoesDeCurso'] & {
    /** O edital pede a indicação de curso para a lista de espera. */
    readonly indicaCursoDaListaDeEspera?: boolean;
  };
};
export type FormularioApresentadoDoProcessoDto =
  components['schemas']['FormularioApresentadoDoProcessoDto'];
export type ProcessoSeletivoResumoDto = components['schemas']['ProcessoSeletivoResumoDto'];
export type TipoProcessoSnapshotDto = components['schemas']['TipoProcessoSnapshotDto'];
export type IniciarEnvioDoDocumentoAPublicarRequest =
  components['schemas']['IniciarEnvioDoDocumentoAPublicarRequest'];
export type IniciarEnvioDoDocumentoDaFaseRequest =
  components['schemas']['IniciarEnvioDoDocumentoDaFaseRequest'];
export type IniciarEnvioDoDocumentoAPublicarDto =
  components['schemas']['IniciarEnvioDoDocumentoAPublicarDto'];
export type DocumentoAPublicarDto = components['schemas']['DocumentoAPublicarDto'];
export type AcessoDocumentoAPublicarDto = components['schemas']['AcessoDocumentoAPublicarDto'];
export type AnexoDoEditalDto = components['schemas']['AnexoDoEditalDto'];
export type DefinirAnexosDoEditalRequest = components['schemas']['DefinirAnexosDoEditalRequest'];
export type AnexoDoEditalRequest = components['schemas']['AnexoDoEditalRequest'];
export type AtoDoProcessoDto = components['schemas']['AtoDoProcessoDto'];
export type DocumentoDoAtoDto = components['schemas']['DocumentoDoAtoDto'];
export type PublicarAtoAvulsoDoProcessoRequest =
  components['schemas']['PublicarAtoAvulsoDoProcessoRequest'];
export type AnexoDoAtoRequest = components['schemas']['AnexoDoAtoRequest'];
export type AtoPublicadoDto = components['schemas']['AtoPublicadoDto'];
export type ProdutosPrevistosDoProcessoDto =
  components['schemas']['ProdutosPrevistosDoProcessoDto'];
export type FaseComProdutosPrevistosDto = components['schemas']['FaseComProdutosPrevistosDto'];
export type EtapaComProdutosPrevistosDto = components['schemas']['EtapaComProdutosPrevistosDto'];
export type ProdutoPrevistoDto = components['schemas']['ProdutoPrevistoDto'];
export type PublicarProdutoDoEditalRequest =
  components['schemas']['PublicarProdutoDoEditalRequest'];
export type ConfiguracaoDivulgacaoDto = components['schemas']['ConfiguracaoDivulgacaoDto'];
export type CampoDivulgacaoDto = components['schemas']['CampoDivulgacaoDto'];

/** Para que serve o documento enviado: o edital oficial, um anexo dele ou um documento de ato. */
export { FinalidadeDoDocumentoCodigo };

/** O que o cronograma do edital declara publicar: a situação de cada item e o que o impede de sair. */
export { ImpedimentoDoProdutoCodigo, SituacaoDoProdutoPrevistoCodigo };
export type ConfiguracaoTaxaInscricaoDto = components['schemas']['ConfiguracaoTaxaInscricaoDto'];
export type DefinirTaxaInscricaoRequest = components['schemas']['DefinirTaxaInscricaoRequest'];
export type DefinirProvaPresencialRequest = components['schemas']['DefinirProvaPresencialRequest'];
export type MunicipioDeProvaInformado = components['schemas']['MunicipioDeProvaInformado'];
export type ProvaPresencialDto = components['schemas']['ProvaPresencialDto'];
export type MunicipioDeProvaDto = components['schemas']['MunicipioDeProvaDto'];
export type FundamentoIsencaoDto = components['schemas']['FundamentoIsencaoDto'];

/** Vocabulário fechado dos fundamentos que a configuração pode referenciar. */
export { FundamentoIsencaoCodigo as FundamentoIsencao };
export type { FundamentoIsencaoCodigo };
export type ConfiguracaoDistribuicaoVagasInput =
  components['schemas']['ConfiguracaoDistribuicaoVagasInput'];
export type ConfiguracaoDistribuicaoVagasDto =
  components['schemas']['ConfiguracaoDistribuicaoVagasDto'];
export type EtapaProcessoInput = components['schemas']['EtapaProcessoInput'];
export type EtapaProcessoDto = components['schemas']['EtapaProcessoDto'];
export type FaseCronogramaInput = components['schemas']['FaseCronogramaInput'];
export type RegraDeDeliberacaoDto = components['schemas']['RegraDeDeliberacaoDto'];
export type RegraDeDeliberacaoInput = components['schemas']['RegraDeDeliberacaoInput'];
export type RegraDeHomologacaoDto = components['schemas']['RegraDeHomologacaoDto'];
export type RegraDeHomologacaoInput = components['schemas']['RegraDeHomologacaoInput'];
export type AlternativaDeCondicoesDto = components['schemas']['AlternativaDeCondicoesDto'];
export type AlternativaDeCondicoesInput = components['schemas']['AlternativaDeCondicoesInput'];
export type CondicaoDeHomologacaoDto = components['schemas']['CondicaoDeHomologacaoDto'];
export type CondicaoDeHomologacaoInput = components['schemas']['CondicaoDeHomologacaoInput'];
export type RegraDeComprovacaoInformada = components['schemas']['RegraDeComprovacaoInformada'];
export type ItemDocumentoExigidoInput = components['schemas']['ItemDocumentoExigidoInput'];
export type DocumentoExigidoDto = components['schemas']['DocumentoExigidoDto'];
export type RegraDeComprovacaoDto = components['schemas']['RegraDeComprovacaoDto'];
export type DadoColetadoDto = components['schemas']['DadoColetadoDto'];
export type DadoColetadoInput = components['schemas']['DadoColetadoInput'];
export type ConfiguracaoDerivacaoDto = components['schemas']['ConfiguracaoDerivacaoDto'];
export type ConfiguracaoDerivacaoInput = components['schemas']['ConfiguracaoDerivacaoInput'];
export type ReferenciaTemporalDadosDto = components['schemas']['ReferenciaTemporalDadosDto'];
export type DefinirReferenciaTemporalDadosRequest =
  components['schemas']['DefinirReferenciaTemporalDadosRequest'];
export type FormularioDto = components['schemas']['FormularioDto'];
export type DefinirFormularioRequest = components['schemas']['DefinirFormularioRequest'];
export type DefinirItensDoFormularioRequest =
  components['schemas']['DefinirItensDoFormularioRequest'];
export type DefinirTermosDoFormularioRequest =
  components['schemas']['DefinirTermosDoFormularioRequest'];
export type AplicacaoDeModeloInput = components['schemas']['AplicacaoDeModeloInput'];
export type AplicacaoDeModeloDto = components['schemas']['AplicacaoDeModeloDto'];
export type ParteDescartadaDto = components['schemas']['ParteDescartadaDto'];
export type DefinirLocalidadeRequest = components['schemas']['DefinirLocalidadeRequest'];
export type DefinirIdentificadorLegivelRequest =
  components['schemas']['DefinirIdentificadorLegivelRequest'];
export type BaseLegalDto = components['schemas']['BaseLegalDto'];
export type FaseCronogramaDto = components['schemas']['FaseCronogramaDto'];
export type RegraRecursoFaseInput = components['schemas']['RegraRecursoFaseInput'];
export type DefinirAlgoritmoContagemPrazoRequest =
  components['schemas']['DefinirAlgoritmoContagemPrazoRequest'];
export type DefinirAtendimentoEspecializadoRequest =
  components['schemas']['DefinirAtendimentoEspecializadoRequest'];
export type ConformidadeProcessoSeletivoDto =
  components['schemas']['ConformidadeProcessoSeletivoDto'];
export type ItemConformidadeDto = components['schemas']['ItemConformidadeDto'];
export type AvisoConformidadeDto = components['schemas']['AvisoConformidadeDto'];
export type ConformidadeLegalProcessoSeletivoDto =
  components['schemas']['ConformidadeLegalProcessoSeletivoDto'];
export type RegraAvaliadaDto = components['schemas']['RegraAvaliadaDto'];
export type PublicarProcessoSeletivoRequest =
  components['schemas']['PublicarProcessoSeletivoRequest'];
export type DadosDoAtoRequest = components['schemas']['DadosDoAtoRequest'];
export type ReferenciaRegraDto = components['schemas']['ReferenciaRegraDto'];
export type ConfiguracaoClassificacaoDto = components['schemas']['ConfiguracaoClassificacaoDto'];
export type DefinirPreenchimentoDasVagasRequest =
  components['schemas']['DefinirPreenchimentoDasVagasRequest'];
export type DefinirOpcoesDeCursoRequest = components['schemas']['DefinirOpcoesDeCursoRequest'] & {
  /** Pede a indicação de curso para a lista de espera. */
  readonly indicaCursoDaListaDeEspera?: boolean;
};
export type DefinirClassificacaoRequest = components['schemas']['DefinirClassificacaoRequest'];
export type RegraEliminacaoDto = components['schemas']['RegraEliminacaoDto'];
export type RegraEliminacaoInput = components['schemas']['RegraEliminacaoInput'];
export type ConfiguracaoDoFadaDto = components['schemas']['ConfiguracaoDoFadaDto'];
export type MunicipioDoFadaDto = components['schemas']['MunicipioDoFadaDto'];
export type DefinirFadaRequest = components['schemas']['DefinirFadaRequest'];
export type DefinirOpcoesDeclaradasRequest = components['schemas']['DefinirOpcoesDoDadoRequest'];
export type CriterioDesempateDto = components['schemas']['CriterioDesempateDto'];
export type CriterioDesempateInput = components['schemas']['CriterioDesempateInput'];
export type SnapshotVigenteDto = components['schemas']['SnapshotVigenteDto'];
