import type { ConfiguracaoDerivacaoDto } from '@uniplus/shared-data/selecao';
import type {
  FormularioDeInscricao,
  FormularioDoProcessoNoRascunho,
} from '../processo-seletivo.models';
import { todosOsCampos } from '@uniplus/shared-inscricao/formulario';
import { dadosCitadosPelaDerivacao } from '../passos/formulario/citantes-no-processo';
import { dadosColetadosPelaInscricao } from '../passos/formulario/dados-coletados-da-inscricao';
import { ehDaInscricao, ehDaIsencao } from '../passos/formulario/obrigatoriedade-na-fase';
import type {
  FaseNoCronograma,
  DadoComFase,
  FormularioQueColeta,
  GrupoDaProducao,
  ProducaoDosDados,
} from './producao-dos-dados';

/** O que o processo do rascunho diz sobre a produção de cada dado. */
export function producaoDoRascunho(
  formulario: FormularioDeInscricao,
  fases: readonly FaseNoCronograma[],
  catalogo: readonly DadoComFase[],
  derivacoesDaOferta: readonly ConfiguracaoDerivacaoDto[],
): ProducaoDosDados {
  return {
    fases,
    formularios: formulariosQueColetam(formulario, fases),
    derivacoes: derivacoesDoProcesso(formulario, derivacoesDaOferta),
    catalogo: new Map(catalogo.map((dado) => [dado.codigo, dado])),
    grupos: gruposDoRascunho(formulario),
  };
}

function formulariosQueColetam(
  formulario: FormularioDeInscricao,
  fases: readonly FaseNoCronograma[],
): readonly FormularioQueColeta[] {
  return formulario.formularios.map((doRascunho) =>
    formularioNaProducao(
      doRascunho,
      fases.find((item) => item.codigo === doRascunho.faseCodigo),
    ),
  );
}

function formularioNaProducao(
  doRascunho: FormularioDoProcessoNoRascunho,
  fase: FaseNoCronograma | undefined,
): FormularioQueColeta {
  const daInscricao = ehDaInscricao(doRascunho, fase);
  return {
    codigo: doRascunho.codigo,
    faseCodigo: doRascunho.faseCodigo,
    daInscricao,
    daIsencao: ehDaIsencao(doRascunho, fase),
    dados: dadosColetadosPeloFormulario(doRascunho, daInscricao),
  };
}

function dadosColetadosPeloFormulario(
  { conteudo }: FormularioDoProcessoNoRascunho,
  daInscricao: boolean,
): ReadonlySet<string> {
  return daInscricao
    ? dadosColetadosPelaInscricao(conteudo)
    : new Set(todosOsCampos(conteudo).map((campo) => campo.dadoCodigo));
}

function derivacoesDoProcesso(
  formulario: FormularioDeInscricao,
  derivacoesDaOferta: readonly ConfiguracaoDerivacaoDto[],
): ProducaoDosDados['derivacoes'] {
  return new Map(
    [...derivacoesDaOferta, ...formulario.derivacao].map((config) => [
      config.codigoDado,
      dadosCitadosPelaDerivacao(config.regras).filter((dado) => dado !== config.codigoDado),
    ]),
  );
}

function gruposDoRascunho(formulario: FormularioDeInscricao): ProducaoDosDados['grupos'] {
  return new Map(
    formulario.formularios.flatMap((doRascunho) =>
      (doRascunho.conteudo.grupos ?? []).map((grupo): [string, GrupoDaProducao] => [
        grupo.codigo,
        {
          codigo: grupo.codigo,
          rotulo: grupo.rotulo,
          campos: grupo.subitens.map((campo) => campo.dadoCodigo),
        },
      ]),
    ),
  );
}
