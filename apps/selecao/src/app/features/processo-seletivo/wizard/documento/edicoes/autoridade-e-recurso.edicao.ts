import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoPublicacaoPrevista,
  DocumentoDaConfiguracaoRecursoDaEtapa,
  DocumentoDaConfiguracaoRegraRecurso,
  FormaDeAberturaDoRecurso,
  RegraDeDivisaoDeVotos,
} from '@uniplus/shared-data/selecao';
import { comCampo } from './secao-do-documento';
import { naEtapa } from './na-etapa';

type Lugar = { readonly tipo: 'fase' | 'etapa'; readonly chave: string };

export function definirBancaResponsavelDaPublicacaoPrevista(
  publicacao: DocumentoDaConfiguracaoPublicacaoPrevista,
  chave: string | undefined,
): DocumentoDaConfiguracaoPublicacaoPrevista {
  if (chave === undefined) return comCampo(publicacao, 'bancaResponsavelChave', undefined);
  const {
    bancasQuePublicamChaves: _bancas,
    bancaResponsavelChave: _banca,
    ...restante
  } = publicacao;
  void _bancas;
  void _banca;
  return { ...restante, bancaResponsavelChave: chave };
}

export function definirBancasQuePublicamNaPublicacaoPrevista(
  publicacao: DocumentoDaConfiguracaoPublicacaoPrevista,
  chaves: readonly string[] | undefined,
): DocumentoDaConfiguracaoPublicacaoPrevista {
  if (chaves === undefined) return comCampo(publicacao, 'bancasQuePublicamChaves', undefined);
  const {
    bancasQuePublicamChaves: _bancas,
    bancaResponsavelChave: _banca,
    ...restante
  } = publicacao;
  void _bancas;
  void _banca;
  return { ...restante, bancasQuePublicamChaves: [...new Set(chaves)] };
}

export function definirFormaDeAberturaDoRecursoDaFase(
  regra: DocumentoDaConfiguracaoRegraRecurso,
  forma: FormaDeAberturaDoRecurso | undefined,
): DocumentoDaConfiguracaoRegraRecurso {
  return comCampo(regra, 'formaDeAberturaDoRecurso', forma);
}

export function definirFormaDeAberturaDoRecursoDaEtapa(
  recurso: DocumentoDaConfiguracaoRecursoDaEtapa,
  forma: FormaDeAberturaDoRecurso | undefined,
): DocumentoDaConfiguracaoRecursoDaEtapa {
  return comCampo(recurso, 'formaDeAberturaDoRecurso', forma);
}

export function definirRegraDeDivisaoDeVotosDaEtapa(
  documento: DocumentoDaConfiguracao,
  chave: string,
  regra: RegraDeDivisaoDeVotos | undefined,
): DocumentoDaConfiguracao {
  return naEtapa(documento, chave, (etapa) => comCampo(etapa, 'regraDeDivisaoDeVotos', regra));
}

export function bancasCandidatasDaPublicacaoPrevista(
  documento: DocumentoDaConfiguracao,
  lugar: Lugar,
) {
  if (lugar.tipo === 'fase')
    return (
      documento.cronograma?.fases?.find((fase) => fase.chave === lugar.chave)?.bancasRequeridas ??
      []
    );
  return documento.etapas?.find((etapa) => etapa.chave === lugar.chave)?.bancas ?? [];
}
