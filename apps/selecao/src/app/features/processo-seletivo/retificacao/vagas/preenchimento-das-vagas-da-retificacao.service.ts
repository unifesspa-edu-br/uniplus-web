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
  mesmaRegra,
  refazerEscolhas,
  type PreenchimentoEscolhido,
} from '../../wizard/shared/preenchimento-das-vagas/escolha-do-preenchimento';
import { opcoesDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/opcoes-do-preenchimento';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const VAZIA: PreenchimentoEscolhido = {
  regraDeOcupacao: null,
  regraDoQuadro: null,
  regraDoMomento: null,
  ordemDeOcupacao: [],
};
const AVISO = 'As escolhas do preenchimento das vagas foram refeitas porque a distribuição mudou.';
const AVISO_DE_FALHA =
  'Esta escolha não pôde ser gravada: com as regras que o processo já tem, ela não forma um preenchimento válido para estas modalidades.';
const CAMPOS = {
  ocupacao: 'regraDeOcupacao',
  quadro: 'regraDoQuadro',
  momento: 'regraDoMomento',
} as const;
type Parte = keyof typeof CAMPOS;

function disponivel(
  regra: RegraEscolhida | null,
  lista: ReturnType<typeof opcoesDoPreenchimento>['ocupacao'],
): boolean {
  return lista.some((item) => item.codigo === regra?.codigo && item.versao === regra.versao);
}

function escolhaDoBloco(
  bloco: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
): PreenchimentoEscolhido {
  return {
    regraDeOcupacao: regraEscolhida(bloco.regraDeOcupacao),
    regraDoQuadro: regraEscolhida(bloco.regraDoQuadroDeRemanejamento),
    regraDoMomento: regraEscolhida(bloco.regraDoMomentoDoRemanejamento),
    ordemDeOcupacao: bloco.ordemDeOcupacao ?? [],
  };
}

function partesAlteradas(
  anterior: ReturnType<typeof preenchimentoDoDocumento>,
  bloco: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
): Parte[] {
  const antes = anterior ? escolhaDoBloco(anterior) : VAZIA;
  const depois = escolhaDoBloco(bloco);
  return (Object.keys(CAMPOS) as Parte[]).filter((item) =>
    versoesDiferentes(antes[CAMPOS[item]], depois[CAMPOS[item]]),
  );
}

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
    daPessoa: boolean;
  } | null>(null);
  private readonly blocoProposto = signal<ReturnType<typeof preenchimentoDoDocumento>>(null);
  private readonly avisoInterno = signal<{ revisao: number; texto: string } | null>(null);
  readonly temEscolhaEmAndamento = computed(() => {
    const andamento = this.andamento();
    return (
      !this.distribuicao.temOfertaAberta() &&
      andamento?.revisao === this.edicao.revisaoDaEdicao() &&
      [
        andamento.escolha.regraDeOcupacao,
        andamento.escolha.regraDoQuadro,
        andamento.escolha.regraDoMomento,
      ].some(Boolean)
    );
  });
  /** A pessoa fez alguma escolha da que está em andamento, inclusive a de ficar sem regra. */
  readonly temEscolhaDaPessoa = computed(
    () => this.temEscolhaEmAndamento() && !!this.andamento()?.daPessoa,
  );
  readonly aviso = computed(() => {
    const aviso = this.avisoInterno();
    return aviso?.revisao === this.edicao.revisaoDaEdicao() ? aviso.texto : null;
  });
  readonly bloco = computed(() => {
    const documento = this.edicao.documento();
    return documento ? preenchimentoDoDocumento(documento) : null;
  });
  /** O preenchimento em uso, quando a tela o propôs sozinha e a pessoa não o mudou. */
  readonly propostaDaTela = computed(() => {
    const proposto = this.blocoProposto();
    return proposto && !versoesDiferentes(this.bloco(), proposto) ? proposto : null;
  });
  readonly conjunto = this.distribuicao.conjunto;
  readonly escolha = computed(() => {
    const andamento = this.andamento();
    if (
      !this.distribuicao.temOfertaAberta() &&
      andamento?.revisao === this.edicao.revisaoDaEdicao()
    )
      return andamento.escolha;
    const bloco = this.bloco();
    if (bloco) return escolhaDoBloco(bloco);
    return VAZIA;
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
      const falta = opcoes.conjunto.length > 0 && !bloco && !this.distribuicao.temOfertaAberta();
      if (pronta && falta && !this.edicao.arquivoCompleto())
        untracked(() => this.propor(this.escolha()));
    });
  }

  escolher(parte: Parte, regra: RegraEscolhida | null): Parte[] {
    if (!this.edicao.base() || this.distribuicao.temOfertaAberta()) return [];
    const bloco = this.bloco();
    if (
      bloco &&
      !this.temEscolhaEmAndamento() &&
      mesmaRegra(escolhaDoBloco(bloco)[CAMPOS[parte]], regra)
    )
      return [];
    return this.propor({ ...this.escolha(), [CAMPOS[parte]]: regra }, parte);
  }

  private propor(proposta: PreenchimentoEscolhido, parte?: Parte): Parte[] {
    if (!this.edicao.base() || this.distribuicao.temOfertaAberta()) return [];
    const escolha = this.bloco() ? proposta : refazerEscolhas(proposta, this.opcoes()).escolha;
    this.anunciarPerda(proposta, escolha);
    const calculado = blocoDoPreenchimento(escolha, this.opcoes());
    if (!calculado) return this.tratarEscolhaIncompleta(proposta, escolha, parte);
    const anterior = this.bloco();
    const bloco = this.blocoParaGravar(anterior, calculado, escolha, parte);
    if (!versoesDiferentes(bloco, anterior)) return [];
    const alteradas = partesAlteradas(anterior, bloco);
    if (!parte && !this.temEscolhaDaPessoa()) this.blocoProposto.set(bloco);
    this.gravar(bloco);
    return alteradas;
  }

  private blocoParaGravar(
    anterior: ReturnType<typeof preenchimentoDoDocumento>,
    calculado: NonNullable<ReturnType<typeof blocoDoPreenchimento>>,
    escolha: PreenchimentoEscolhido,
    parte?: Parte,
  ): NonNullable<ReturnType<typeof preenchimentoDoDocumento>> {
    if (!anterior || !parte) return calculado;
    return this.temEscolhaEmAndamento()
      ? this.aplicarPartesTrocadas(anterior, calculado, escolha)
      : this.atualizarParte(anterior, calculado, parte);
  }

  private gravar(bloco: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>): void {
    this.edicao.aplicar((doc) => definirPreenchimentoDasVagas(doc, bloco));
    this.andamento.set(null);
  }

  private tratarEscolhaIncompleta(
    proposta: PreenchimentoEscolhido,
    escolha: PreenchimentoEscolhido,
    parte?: Parte,
  ): Parte[] {
    if (!this.bloco() || this.podeGuardarEscolha(escolha, parte))
      this.guardarEscolha(proposta, escolha, parte);
    else if (parte)
      this.avisoInterno.set({ revisao: this.edicao.revisaoDaEdicao(), texto: AVISO_DE_FALHA });
    return [];
  }

  private podeGuardarEscolha(escolha: PreenchimentoEscolhido, parte?: Parte): boolean {
    const bloco = this.bloco();
    if (!bloco || !parte) return false;
    const opcoes = this.opcoes();
    const valida = (item: Parte, valor: PreenchimentoEscolhido) =>
      (item === 'momento' && !valor[CAMPOS[item]]) || disponivel(valor[CAMPOS[item]], opcoes[item]);
    const gravada = escolhaDoBloco(bloco);
    return (
      valida(parte, escolha) &&
      this.temSubstitutas(gravada, parte) &&
      (Object.keys(CAMPOS) as Parte[]).some(
        (item) => item !== parte && !valida(item, gravada) && !valida(item, escolha),
      )
    );
  }

  private temSubstitutas(gravada: PreenchimentoEscolhido, parte: Parte): boolean {
    const opcoes = this.opcoes();
    return (Object.keys(CAMPOS) as Parte[]).every(
      (item) =>
        item === parte ||
        item === 'momento' ||
        disponivel(gravada[CAMPOS[item]], opcoes[item]) ||
        opcoes[item].length > 0,
    );
  }

  private anunciarPerda(proposta: PreenchimentoEscolhido, escolha: PreenchimentoEscolhido): void {
    if (!this.bloco() && this.escolhasPerdidas(this.escolhasExplicitas(), proposta, escolha).length)
      this.anunciar();
  }

  private aplicarPartesTrocadas(
    anterior: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
    calculado: NonNullable<ReturnType<typeof blocoDoPreenchimento>>,
    escolha: PreenchimentoEscolhido,
  ): NonNullable<ReturnType<typeof preenchimentoDoDocumento>> {
    const gravada = escolhaDoBloco(anterior);
    return (Object.keys(CAMPOS) as Parte[]).reduce(
      (bloco, parte) =>
        versoesDiferentes(gravada[CAMPOS[parte]], escolha[CAMPOS[parte]])
          ? this.atualizarParte(bloco, calculado, parte)
          : bloco,
      anterior,
    );
  }

  private atualizarParte(
    anterior: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
    calculado: NonNullable<ReturnType<typeof blocoDoPreenchimento>>,
    parte: Parte,
  ): NonNullable<ReturnType<typeof preenchimentoDoDocumento>> {
    if (parte === 'ocupacao')
      return {
        ...anterior,
        regraDeOcupacao: calculado.regraDeOcupacao,
        ordemDeOcupacao: calculado.ordemDeOcupacao,
      };
    if (parte === 'quadro') return this.atualizarQuadro(anterior, calculado);
    return { ...anterior, regraDoMomentoDoRemanejamento: calculado.regraDoMomentoDoRemanejamento };
  }

  private atualizarQuadro(
    anterior: NonNullable<ReturnType<typeof preenchimentoDoDocumento>>,
    calculado: NonNullable<ReturnType<typeof blocoDoPreenchimento>>,
  ): NonNullable<ReturnType<typeof preenchimentoDoDocumento>> {
    return {
      ...anterior,
      regraDoQuadroDeRemanejamento: calculado.regraDoQuadroDeRemanejamento,
      quadroDeRemanejamento: calculado.quadroDeRemanejamento,
    };
  }

  private guardarEscolha(
    proposta: PreenchimentoEscolhido,
    escolha: PreenchimentoEscolhido,
    parte?: Parte,
  ): void {
    const explicitas = this.escolhasExplicitas();
    const perdidas = this.escolhasPerdidas(explicitas, proposta, escolha);
    const daPessoa = !!parte || this.temEscolhaDaPessoa();
    this.andamento.set({
      revisao: this.edicao.revisaoDaEdicao(),
      escolha,
      explicitas: this.explicitasRestantes(explicitas, perdidas, escolha, parte),
      daPessoa,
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

  private anunciar(texto = AVISO): void {
    this.avisoInterno.set({ revisao: this.edicao.revisaoDaEdicao(), texto });
    this.anuncio.anunciar(texto);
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
