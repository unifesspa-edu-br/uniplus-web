import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import {
  definirPreenchimentoDasVagas,
  preenchimentoDoDocumento,
} from '../../wizard/documento/edicoes/preenchimento-das-vagas.edicao';
import { regraEscolhida, type RegraEscolhida } from '../../wizard/documento/regra-escolhida';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import {
  blocoDoPreenchimento,
  refazerEscolhas,
  type PreenchimentoEscolhido,
} from '../../wizard/shared/preenchimento-das-vagas/escolha-do-preenchimento';
import { opcoesDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/opcoes-do-preenchimento';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { modalidadesDoDocumento } from './conjunto-do-documento';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const VAZIA: PreenchimentoEscolhido = {
  regraDeOcupacao: null,
  regraDoQuadro: null,
  regraDoMomento: null,
  ordemDeOcupacao: [],
};
const AVISO = 'As escolhas do preenchimento das vagas foram refeitas porque a distribuição mudou.';
const CAMPOS = {
  ocupacao: 'regraDeOcupacao',
  quadro: 'regraDoQuadro',
  momento: 'regraDoMomento',
} as const;
type Parte = keyof typeof CAMPOS;

@Injectable()
export class PreenchimentoDasVagasDaRetificacao {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly catalogo = inject(CatalogoDasRegrasDoPreenchimento);
  private readonly distribuicao = inject(RegrasDeDistribuicaoDoDocumento);
  private readonly anuncio = inject(AnuncioDaConclusao);
  private readonly andamento = signal<{
    revisao: number;
    escolha: PreenchimentoEscolhido;
    explicitas: readonly Parte[];
  } | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly bloco = computed(() => {
    const documento = this.edicao.documento();
    return documento ? preenchimentoDoDocumento(documento) : null;
  });
  readonly conjunto = computed(
    () => {
      const documento = this.edicao.documento();
      return documento ? modalidadesDoDocumento(documento) : [];
    },
    { equal: (a, b) => !versoesDiferentes(a, b) },
  );
  readonly escolha = computed(() => {
    const bloco = this.bloco();
    if (bloco)
      return {
        regraDeOcupacao: regraEscolhida(bloco.regraDeOcupacao),
        regraDoQuadro: regraEscolhida(bloco.regraDoQuadroDeRemanejamento),
        regraDoMomento: regraEscolhida(bloco.regraDoMomentoDoRemanejamento),
        ordemDeOcupacao: bloco.ordemDeOcupacao ?? [],
      };
    const andamento = this.andamento();
    return andamento?.revisao === this.edicao.revisaoDaEdicao() ? andamento.escolha : VAZIA;
  });
  readonly opcoes = computed(
    () =>
      opcoesDoPreenchimento({
        regras: this.catalogo.regras(),
        conjunto: this.conjunto(),
        temOfertaAberta: this.distribuicao.temOfertaAberta(),
      }),
    { equal: (a, b) => !versoesDiferentes(a, b) },
  );

  constructor() {
    effect(() => {
      const pronta =
        this.catalogo.situacao() === 'pronta' && this.distribuicao.situacao() === 'pronta';
      const opcoes = this.opcoes();
      const bloco = this.bloco();
      if (pronta && opcoes.conjunto.length && !bloco && !this.distribuicao.temOfertaAberta())
        untracked(() => this.propor(this.escolha()));
    });
  }

  escolher(parte: Parte, regra: RegraEscolhida | null): boolean {
    if (!this.edicao.base() || this.distribuicao.temOfertaAberta()) return false;
    return this.propor({ ...this.escolha(), [CAMPOS[parte]]: regra }, parte);
  }

  private propor(proposta: PreenchimentoEscolhido, parte?: Parte): boolean {
    if (!this.edicao.base() || this.distribuicao.temOfertaAberta()) return false;
    const escolha = this.bloco() ? proposta : refazerEscolhas(proposta, this.opcoes()).escolha;
    const calculado = blocoDoPreenchimento(escolha, this.opcoes());
    const anterior = this.bloco();
    if (!calculado) {
      if (!anterior) this.guardarEscolha(proposta, escolha, parte);
      return false;
    }
    const bloco = anterior && parte ? this.atualizarParte(anterior, calculado, parte) : calculado;
    if (!versoesDiferentes(bloco, anterior)) return false;
    this.edicao.aplicar((doc) => definirPreenchimentoDasVagas(doc, bloco));
    return true;
  }

  private atualizarParte(
    anterior: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
    calculado: NonNullable<ReturnType<typeof blocoDoPreenchimento>>,
    parte: Parte,
  ): NonNullable<ReturnType<typeof preenchimentoDoDocumento>> {
    return {
      ...anterior,
      ...(parte === 'ocupacao' && { regraDeOcupacao: calculado.regraDeOcupacao, ordemDeOcupacao: calculado.ordemDeOcupacao }),
      ...(parte === 'quadro' && { regraDoQuadroDeRemanejamento: calculado.regraDoQuadroDeRemanejamento, quadroDeRemanejamento: calculado.quadroDeRemanejamento }),
      ...(parte === 'momento' && { regraDoMomentoDoRemanejamento: calculado.regraDoMomentoDoRemanejamento }),
    };
  }

  private guardarEscolha(
    proposta: PreenchimentoEscolhido,
    escolha: PreenchimentoEscolhido,
    parte?: Parte,
  ): void {
    const explicitas = this.escolhasExplicitas();
    const perdidas = this.escolhasPerdidas(explicitas, proposta, escolha);
    if (perdidas.length) this.anunciar();
    this.andamento.set({
      revisao: this.edicao.revisaoDaEdicao(),
      escolha,
      explicitas: this.explicitasRestantes(explicitas, perdidas, escolha, parte),
    });
  }

  private escolhasExplicitas(): readonly Parte[] {
    const anterior = this.andamento();
    return anterior?.revisao === this.edicao.revisaoDaEdicao() ? anterior.explicitas : [];
  }

  private escolhasPerdidas(
    explicitas: readonly Parte[],
    proposta: PreenchimentoEscolhido,
    escolha: PreenchimentoEscolhido,
  ): Parte[] {
    return explicitas.filter((item) =>
      versoesDiferentes(proposta[CAMPOS[item]], escolha[CAMPOS[item]]),
    );
  }

  private anunciar(): void {
    this.aviso.set(AVISO);
    this.anuncio.anunciar(AVISO);
  }

  private explicitasRestantes(
    explicitas: readonly Parte[],
    perdidas: readonly Parte[],
    escolha: PreenchimentoEscolhido,
    parte?: Parte,
  ): Parte[] {
    return [
      ...explicitas.filter((item) => !perdidas.includes(item) && item !== parte),
      ...(parte && escolha[CAMPOS[parte]] ? [parte] : []),
    ];
  }
}
