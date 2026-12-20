import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import type { DistribuicaoDeVagas, ModalidadeDaOferta } from '../../processo-seletivo.models';
import { decodificarComposicaoVagas } from '../../passos/vagas/composicao-de-vagas';
import { comOfertasPropriasMarcadas } from '../../passos/vagas/padrao-do-edital';
import type { PreenchimentoEscolhido } from '../preenchimento-das-vagas/escolha-do-preenchimento';

export function preenchimentoDe(dto: ProcessoSeletivoDto): PreenchimentoEscolhido | null {
  const bloco = dto.preenchimentoDasVagas;
  if (!bloco) return null;
  return {
    regraDeOcupacao: regraEscolhidaDe(bloco.regraDeOcupacao),
    regraDoQuadro: regraEscolhidaDe(bloco.regraDoQuadroDeRemanejamento),
    regraDoMomento: bloco.regraDoMomentoDoRemanejamento
      ? regraEscolhidaDe(bloco.regraDoMomentoDoRemanejamento)
      : null,
    ordemDeOcupacao: [...bloco.ordemDeOcupacao],
  };
}

function regraEscolhidaDe(regra: { codigo: string; versao: string }) {
  return { codigo: regra.codigo, versao: regra.versao };
}

type DistribuicaoGravada = ProcessoSeletivoDto['distribuicaoVagas'][number];
type ModalidadeGravada = DistribuicaoGravada['modalidades'][number];

/**
 * Projeta a distribuição de vagas gravada com os identificadores **de origem**, que é o que o
 * comando recebe: o `id` do detalhe identifica o snapshot, não a entidade do catálogo. Os números
 * voltam como texto porque é o que o campo edita.
 *
 * Só as quantidades que o edital declarou voltam como entrada: reenviar as calculadas faria o
 * servidor recusar a configuração que ele mesmo devolveu.
 */
export function distribuicoesDe(dto: ProcessoSeletivoDto): DistribuicaoDeVagas[] {
  return comOfertasPropriasMarcadas((dto.distribuicaoVagas ?? []).map(distribuicaoDe));
}

function distribuicaoDe(distribuicao: DistribuicaoGravada): DistribuicaoDeVagas {
  return {
    ofertaCursoId: distribuicao.ofertaCursoOrigemId,
    voBase: String(distribuicao.vagasOfertadasBase),
    pr: comoDecimalPtBr(distribuicao.percentualDaReservaLegal),
    ...regrasDaDistribuicaoDe(distribuicao),
    referenciaReservaDemograficaId: distribuicao.referenciaDemografica?.origemId ?? null,
    ajusteDoQuadro: distribuicao.ajusteDoQuadro,
    modalidades: distribuicao.modalidades.map(modalidadeDe),
    quadro: quadroDeclaradoDe(distribuicao),
  };
}

function regrasDaDistribuicaoDe(distribuicao: DistribuicaoGravada) {
  return {
    regraDistribuicaoCodigo: distribuicao.regraDistribuicao.codigo,
    regraDistribuicaoVersao: distribuicao.regraDistribuicao.versao,
    ramoDaDistribuicao: distribuicao.ramoDaDistribuicao,
    regraAjusteCodigo: distribuicao.regraAjuste?.codigo ?? null,
    regraAjusteVersao: distribuicao.regraAjuste?.versao ?? null,
  };
}

function modalidadeDe(modalidade: ModalidadeGravada): ModalidadeDaOferta {
  return {
    id: modalidade.modalidadeOrigemId,
    codigo: modalidade.codigo,
    nome: modalidade.nome,
    gravada: gravadaDe(modalidade),
  };
}

function gravadaDe(modalidade: ModalidadeGravada): NonNullable<ModalidadeDaOferta['gravada']> {
  return {
    descricao: modalidade.descricao,
    composicaoVagas: decodificarComposicaoVagas(modalidade.composicaoVagas.codigo),
    composicaoOrigemCodigo: modalidade.composicaoOrigemCodigo,
    regraRemanejamento: modalidade.regraRemanejamento?.codigo ?? null,
    remanejamentoDestino: modalidade.remanejamentoDestino,
    remanejamentoPar: modalidade.remanejamentoPar,
    remanejamentoFallback: modalidade.remanejamentoFallback,
  };
}

/**
 * O quadro do rascunho é a declaração do edital, lida de `quantidadeDeclarada` em cada modalidade.
 * O `quadro` devolvido é o resultado do cálculo, já com o ajuste aplicado: reenviá-lo como entrada
 * trocaria, sem aviso, o que o edital declarou pelo que o ajuste sobrou. Modalidade com a
 * quantidade calculada pela regra não tem declaração e fica fora.
 */
function quadroDeclaradoDe(distribuicao: DistribuicaoGravada): DistribuicaoDeVagas['quadro'] {
  return distribuicao.modalidades.flatMap((modalidade) =>
    modalidade.quantidadeDeclarada === null
      ? []
      : [
          {
            modalidadeId: modalidade.modalidadeOrigemId,
            quantidade: String(modalidade.quantidadeDeclarada),
          },
        ],
  );
}

/**
 * O separador decimal do campo é a vírgula; devolver o ponto de `String(0.5)` faria a tela reabrir
 * com grafia diferente da que ela mesma pediu.
 */
function comoDecimalPtBr(valor: number | null): string {
  return valor === null ? '' : String(valor).replace('.', ',');
}
