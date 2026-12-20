import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';

import type { RegraEscolhida } from '../../../documento/regra-escolhida';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { regraPorChave } from '../../../shared/regra-por-chave';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import {
  blocoDoPreenchimento,
  refazerEscolhas,
  type PreenchimentoEscolhido,
} from '../../../shared/preenchimento-das-vagas/escolha-do-preenchimento';
import { opcoesDoPreenchimento } from '../../../shared/preenchimento-das-vagas/opcoes-do-preenchimento';
import {
  colocarNaPosicao,
  moverNaOrdem,
} from '../../../shared/preenchimento-das-vagas/ordem-de-ocupacao';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { uniaoDasModalidades } from '../modalidades-do-quadro';
import { PADRAO_VAZIO } from '../padrao-do-edital';
import { EstadoDoPassoDeVagas } from './estado-do-passo-de-vagas';

const VAZIA: PreenchimentoEscolhido = {
  regraDeOcupacao: null,
  regraDoQuadro: null,
  regraDoMomento: null,
  ordemDeOcupacao: [],
};
const AVISO = 'As escolhas do preenchimento das vagas foram refeitas porque a distribuição mudou.';

@Injectable()
export class EscolhaDoPreenchimento {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly estado = inject(EstadoDoPassoDeVagas);
  private readonly catalogos = inject(CatalogosDeDistribuicao);
  private readonly catalogo = inject(CatalogoDasRegrasDoPreenchimento);
  private readonly anuncio = inject(AnuncioDaConclusao);
  private geracao = -1;
  private carregouDoServidor = false;

  readonly aviso = signal<string | null>(null);
  readonly conjunto = computed(() =>
    uniaoDasModalidades(PADRAO_VAZIO, this.estado.distribuicoes()).map((m) => m.codigo),
  );
  readonly temOfertaAberta = computed(() =>
    this.estado.distribuicoes().some((oferta) => {
      const regra = regraPorChave(
        this.catalogos.regrasDistribuicao(),
        oferta.regraDistribuicaoCodigo,
        oferta.regraDistribuicaoVersao,
      );
      return regra !== undefined && regra.modalidadesAdmitidas == null;
    }),
  );
  readonly opcoes = computed(() =>
    opcoesDoPreenchimento({
      regras: this.catalogo.regras(),
      conjunto: this.conjunto(),
      temOfertaAberta: this.temOfertaAberta(),
    }),
  );
  readonly escolha = computed(() => this.store.draft().vagas.preenchimento ?? VAZIA);
  readonly bloco = computed(() =>
    this.estado.distribuicoes().length === 0 || this.temOfertaAberta()
      ? null
      : blocoDoPreenchimento(this.escolha(), this.opcoes()),
  );

  constructor() {
    effect(() => {
      const geracao = this.store.geracao();
      const consulta = this.store.emConsulta();
      const pronta = this.catalogo.situacao() === 'pronta' && !this.catalogos.carregando();
      const ofertas = this.estado.distribuicoes();
      const opcoes = this.opcoes();
      untracked(() => this.atualizar(geracao, consulta, pronta && ofertas.length > 0, opcoes));
    });
  }

  escolher(parte: 'ocupacao' | 'quadro' | 'momento', regra: RegraEscolhida | null): void {
    if (this.store.emConsulta()) return;
    const campo = {
      ocupacao: 'regraDeOcupacao',
      quadro: 'regraDoQuadro',
      momento: 'regraDoMomento',
    } as const;
    this.gravar(
      refazerEscolhas({ ...this.escolha(), [campo[parte]]: regra }, this.opcoes()).escolha,
    );
  }

  mudarOrdem(codigo: string, destino: 'subir' | 'descer' | number): void {
    if (this.store.emConsulta()) return;
    const atual = this.escolha();
    const ordem =
      typeof destino === 'number'
        ? colocarNaPosicao(atual.ordemDeOcupacao, codigo, destino)
        : moverNaOrdem(atual.ordemDeOcupacao, codigo, destino);
    this.gravar({ ...atual, ordemDeOcupacao: ordem });
  }

  private atualizar(
    geracao: number,
    consulta: boolean,
    pronta: boolean,
    opcoes: ReturnType<typeof opcoesDoPreenchimento>,
  ): void {
    this.conferirGeracao(geracao);
    if (consulta || !pronta) return;
    const resultado = refazerEscolhas(this.escolha(), opcoes);
    if (resultado.mudou) this.gravar(resultado.escolha);
    if (resultado.mudou) this.anunciarMudanca();
    this.carregouDoServidor = true;
  }

  private anunciarMudanca(): void {
    if (!this.carregouDoServidor || !this.estado.quadroAlterado()) return;
    this.aviso.set(AVISO);
    this.anuncio.anunciar(AVISO);
  }

  private conferirGeracao(geracao: number): void {
    if (this.geracao === geracao) return;
    this.geracao = geracao;
    this.carregouDoServidor = false;
    this.aviso.set(null);
  }

  private gravar(preenchimento: PreenchimentoEscolhido): void {
    this.store.patchObjectSection('vagas', { preenchimento });
  }
}
