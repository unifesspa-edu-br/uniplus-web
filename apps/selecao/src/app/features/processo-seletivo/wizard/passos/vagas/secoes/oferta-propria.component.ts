import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  EnvironmentInjector,
  inject,
  input,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ModalidadeDto } from '@uniplus/shared-data/configuracao';
import { codigoComNome, idsDeDescricao } from '@uniplus/shared-utils';

import { DistribuicaoDeVagas } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { focarAposRenderizar } from '../../../shared/foco-apos-renderizar';
import { paradaDaEdicaoDoPasso } from '../../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { regraPorChave } from '../../../shared/regra-por-chave';
import { nomeDaRegra } from '../../../shared/nome-da-regra';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import {
  problemasDeModalidadeForaDoCatalogo,
  problemasDeModalidadeForaDoRol,
} from '../dependencias-do-quadro';
import { ehRamoFederal } from '../composicao-de-vagas';
import { padraoAposTrocarDeRegra, trocaDescartaEscolhasDaOferta } from '../edicao-do-padrao';
import { modalidadesDoRol } from '../modalidades-da-distribuicao';
import { idBaseDaOfertaPropria, idDaAcaoConfigurarAParte } from '../oferta-propria';
import { PadraoDoEdital } from '../padrao-do-edital';
import { ConferenciaDoQuadro } from '../servicos/conferencia-do-quadro.service';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { problemasDePr } from '../validacao-da-distribuicao';
import { AVISO_DA_TROCA_DE_REGRA } from './regra-da-distribuicao.component';

/** Escreve no campo só quando o valor mudou, para não mexer no cursor de quem está digitando. */
function definirSeDiferente(controle: FormControl<string>, valor: string): void {
  if (controle.value !== valor) controle.setValue(valor, { emitEvent: false });
}

/** A configuração de uma oferta que não segue o padrão: os mesmos campos dele, só para ela. */
@Component({
  selector: 'sel-oferta-propria',
  imports: [ReactiveFormsModule],
  templateUrl: './oferta-propria.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class OfertaPropriaComponent {
  protected readonly nomeDaRegra = nomeDaRegra;
  readonly oferta = input.required<DistribuicaoDeVagas>();

  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogos = inject(CatalogosDeDistribuicao);
  protected readonly estado = inject(EstadoDoPassoDeVagas);
  private readonly conferencia = inject(ConferenciaDoQuadro);
  private readonly construtor = inject(NonNullableFormBuilder);
  /** Do aplicativo, e não do componente: este é destruído antes de o foco poder ser devolvido. */
  private readonly injetorDoAplicativo = inject(EnvironmentInjector);
  protected readonly parada = paradaDaEdicaoDoPasso();
  protected readonly codigoComNome = codigoComNome;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly avisoDaTrocaDeRegra = AVISO_DA_TROCA_DE_REGRA;

  protected readonly rotulo = computed(() =>
    this.catalogos.rotuloDaOfertaOuSemNome(this.oferta().ofertaCursoId),
  );
  protected readonly idBase = computed(() => idBaseDaOfertaPropria(this.oferta().ofertaCursoId));
  protected readonly ehFederal = computed(() => ehRamoFederal(this.oferta().ramoDaDistribuicao));

  protected readonly problemas = computed(() => [
    ...this.conferencia.problemasDaOfertaPropria(this.oferta()),
    ...problemasDeModalidadeForaDoCatalogo(this.oferta(), this.catalogos.modalidadePorId()),
    ...problemasDeModalidadeForaDoRol(this.oferta(), this.rol()),
  ]);
  protected readonly semRegra = computed(
    () =>
      this.oferta().regraDistribuicaoCodigo === '' || this.oferta().regraDistribuicaoVersao === '',
  );
  protected readonly prInvalido = computed(
    () => this.ehFederal() && problemasDePr(this.oferta().pr).length > 0,
  );
  protected readonly semAjuste = computed(
    () =>
      this.ehFederal() &&
      (this.oferta().regraAjusteCodigo === null || this.oferta().regraAjusteVersao === null),
  );
  protected readonly semReferencia = computed(
    () => this.ehFederal() && this.oferta().referenciaReservaDemograficaId === null,
  );

  protected readonly regraEscolhida = computed(() =>
    regraPorChave(
      this.catalogos.regrasDistribuicao(),
      this.oferta().regraDistribuicaoCodigo,
      this.oferta().regraDistribuicaoVersao,
    ),
  );
  protected readonly rol = computed(() => this.regraEscolhida()?.modalidadesAdmitidas ?? null);
  protected readonly modalidadesOferecidas = computed(() =>
    modalidadesDoRol(this.catalogos.modalidades(), this.rol()),
  );

  protected readonly formulario = this.construtor.group({
    regra: '|',
    pr: '',
    ajuste: '|',
    referencia: '',
  });

  private readonly valoresDaOferta = computed(() => {
    const oferta = this.oferta();
    return {
      regra: `${oferta.regraDistribuicaoCodigo}|${oferta.regraDistribuicaoVersao}`,
      pr: oferta.pr,
      ajuste: `${oferta.regraAjusteCodigo ?? ''}|${oferta.regraAjusteVersao ?? ''}`,
      referencia: oferta.referenciaReservaDemograficaId ?? '',
    };
  });

  private readonly trocaAguardaConfirmacao = computed(
    () => this.estado.trocaDeRegraPendente()?.ofertaCursoId === this.oferta().ofertaCursoId,
  );

  /** Com a troca de regra aguardando confirmação, o campo da regra mostra a escolha, não a oferta. */
  private readonly camposSeguemAOferta = effect(() => {
    const valores = this.valoresDaOferta();
    const trocaAguardaConfirmacao = this.trocaAguardaConfirmacao();
    const { regra, pr, ajuste, referencia } = this.formulario.controls;
    untracked(() => {
      if (!trocaAguardaConfirmacao) definirSeDiferente(regra, valores.regra);
      definirSeDiferente(pr, valores.pr);
      definirSeDiferente(ajuste, valores.ajuste);
      definirSeDiferente(referencia, valores.referencia);
    });
  });

  private readonly camposSeguemALiberacaoDaEdicao = effect(() => {
    const liberada = this.store.aceitaEdicao();
    untracked(() => {
      if (liberada) this.formulario.enable({ emitEvent: false });
      else this.formulario.disable({ emitEvent: false });
    });
  });

  constructor() {
    const { regra, pr, ajuste, referencia } = this.formulario.controls;
    this.aoEscolher(regra, (valor) => {
      this.escolherRegra(valor);
    });
    this.aoEscolher(pr, (valor) => {
      this.alterarPr(valor);
    });
    this.aoEscolher(ajuste, (valor) => {
      this.escolherAjuste(valor);
    });
    this.aoEscolher(referencia, (valor) => {
      this.escolherReferencia(valor);
    });
  }

  /** Só a escolha do operador chega aqui: os campos que seguem a oferta não emitem. */
  private aoEscolher(campo: FormControl<string>, tratar: (valor: string) => void): void {
    campo.valueChanges.pipe(takeUntilDestroyed()).subscribe(tratar);
  }

  private escolherRegra(valor: string): void {
    const [codigo = '', versao = ''] = valor.split('|');
    const patch = this.patchDaTroca(codigo, versao);

    if (trocaDescartaEscolhasDaOferta(this.oferta(), patch, this.catalogos.modalidadePorId())) {
      const ofertaCursoId = this.oferta().ofertaCursoId;
      this.estado.trocaDeRegraPendente.set({ codigo, versao, ofertaCursoId });
      return;
    }
    this.alterar(patch);
  }

  private patchDaTroca(codigo: string, versao: string): Partial<PadraoDoEdital> {
    const regra = regraPorChave(this.catalogos.regrasDistribuicao(), codigo, versao);

    return padraoAposTrocarDeRegra(this.oferta(), {
      codigo,
      versao,
      ramo: regra?.ramoDaDistribuicao ?? null,
      rol: regra?.modalidadesAdmitidas ?? null,
      catalogo: this.catalogos.modalidades(),
    });
  }

  confirmarTroca(): void {
    const pendente = this.estado.trocaDeRegraPendente();
    if (pendente === null) return;

    this.estado.trocaDeRegraPendente.set(null);
    this.alterar(this.patchDaTroca(pendente.codigo, pendente.versao));
  }

  cancelarTroca(): void {
    this.estado.trocaDeRegraPendente.set(null);
  }

  private escolherAjuste(valor: string): void {
    const [codigo, versao] = valor.split('|');
    this.alterar({
      regraAjusteCodigo: codigo === undefined || codigo === '' ? null : codigo,
      regraAjusteVersao: versao === undefined || versao === '' ? null : versao,
    });
  }

  private escolherReferencia(valor: string): void {
    this.alterar({ referenciaReservaDemograficaId: valor === '' ? null : valor });
  }

  private alterarPr(pr: string): void {
    this.alterar({ pr });
  }

  protected modalidadeSelecionada(modalidadeId: string): boolean {
    return this.oferta().modalidades.some((modalidade) => modalidade.id === modalidadeId);
  }

  /** Rol fechado não é escolha do operador: a regra já a fez. */
  protected alternarModalidade(modalidade: ModalidadeDto): void {
    const atuais = this.oferta().modalidades;
    this.alterar({
      modalidades: this.modalidadeSelecionada(modalidade.id)
        ? atuais.filter((item) => item.id !== modalidade.id)
        : [...atuais, { id: modalidade.id, codigo: modalidade.codigo, nome: modalidade.nome }],
    });
  }

  /** O editor sai da tela com a troca de ramo: o foco volta à ação da mesma oferta no quadro. */
  protected voltarAoPadrao(): void {
    if (this.parada.parada()) return;
    const ofertaCursoId = this.oferta().ofertaCursoId;
    this.estado.voltarAoPadrao(ofertaCursoId);
    focarAposRenderizar(this.injetorDoAplicativo, idDaAcaoConfigurarAParte(ofertaCursoId));
  }

  private alterar(patch: Parameters<EstadoDoPassoDeVagas['alterarOferta']>[1]): void {
    this.estado.alterarOferta(this.oferta().ofertaCursoId, patch);
  }
}
