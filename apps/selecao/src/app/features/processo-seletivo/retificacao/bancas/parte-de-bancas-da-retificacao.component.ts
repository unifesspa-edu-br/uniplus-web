import { CAMPOS_DE_DELIBERACAO, recusasDoDestino } from './destino-do-campo-da-banca';
import type { RecusasDaBancaPorCampo } from '../../wizard/shared/deliberacao/recusas-da-regra';
import { entradasInvalidasDoComponente } from '../entradas-invalidas-do-componente';
import { nomeDoCatalogo, RotulosDoCatalogo } from './rotulos-do-catalogo';
import { nomeDoFormulario } from '../nome-do-formulario';
import { EntradasInvalidasDaRetificacao } from '../entradas-invalidas-da-retificacao';
import { idsDosParametros } from '../../wizard/shared/configuracao-do-recurso/ids-dos-parametros';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
} from '@angular/core';
import type {
  DocumentoDaConfiguracaoEtapa,
  DocumentoDaConfiguracaoPropriedadesDoRecurso,
  MotivoDeDecisaoDto,
} from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { CaraterDaEtapa } from '@uniplus/shared-data/selecao';
import { AutoridadeERecursoComponent } from './autoridade-e-recurso.component';
import { ItensDeConferenciaComponent } from './itens-de-conferencia.component';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import { FASE_SEM_NOME_INFORMADO } from '../nome-da-fase';
import { ComposicaoDaBancaComponent } from './composicao-da-banca.component';
import { SessaoEDeclaracaoComponent } from './sessao-e-declaracao.component';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { focarAposRenderizar } from '../../wizard/shared/foco-apos-renderizar';
import { ListaDeBancasComponent } from '../../wizard/shared/bancas/lista-de-bancas.component';
import { ConsequenciaDaAusenciaComponent } from '../../wizard/shared/bancas/consequencia-da-ausencia.component';
import { RegraDeDeliberacaoComponent } from '../../wizard/shared/deliberacao/regra-de-deliberacao.component';
import { ParametrosDoRecursoComponent } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso.component';
import { MotivosDaFaseOuEtapaComponent } from '../../wizard/shared/motivos/motivos-da-fase-ou-etapa.component';
import type { BancaDeclarada } from '../../wizard/modelos/banca.models';
import type {
  IdentidadeDoMotivo,
  MotivoNoDocumento,
} from '../../wizard/shared/motivos/motivo-no-documento';
import type { AlteracaoDosParametros } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso';
import {
  bancaParaDocumento,
  bancaParaModelo,
} from '../../wizard/documento/adaptadores/banca.adaptador';
import { chavesDoDocumento, chavesTomadas } from '../../wizard/documento/chaves-tomadas';
import {
  alterarBanca,
  incluirBanca,
  removerBanca,
  alterarParametrosDoRecursoDaFase,
  alterarParametrosDoRecursoDaEtapa,
} from '../../wizard/documento/edicoes/bancas.edicao';
import {
  escolherMotivo,
  motivoDoDocumento,
  motivosDoLugar,
  retirarMotivo,
} from '../../wizard/documento/edicoes/motivos.edicao';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { faseEmConsulta, mensagemDaFaseEmConsulta } from '../consulta-da-fase';
import {
  alterarRecurso,
  entradaNumericaInvalida,
  leitura,
  parametros,
  retirarPrazo,
} from './recurso-da-retificacao';

type Fase = NonNullable<NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']>[number];
type Lugar = { readonly tipo: 'fase' | 'etapa'; readonly chave: string };

@Component({
  selector: 'sel-parte-de-bancas-da-retificacao',
  imports: [
    AutoridadeERecursoComponent,
    ListaDeBancasComponent,
    ComposicaoDaBancaComponent,
    SessaoEDeclaracaoComponent,
    ItensDeConferenciaComponent,
    RecusasDoCampoComponent,
    ConsequenciaDaAusenciaComponent,
    RegraDeDeliberacaoComponent,
    ParametrosDoRecursoComponent,
    MotivosDaFaseOuEtapaComponent,
  ],
  templateUrl: './parte-de-bancas-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParteDeBancasDaRetificacaoComponent {
  readonly recusasPorBanca = input<ReadonlyMap<string, readonly RecusaOrdenada[]>>(new Map());
  readonly recusasPorItem = input<ReadonlyMap<string, readonly RecusaOrdenada[]>>(new Map());
  readonly fase = input<Fase>();
  readonly etapa = input<DocumentoDaConfiguracaoEtapa>();
  readonly catalogo = input.required<readonly MotivoDeDecisaoDto[]>();
  readonly catalogoCarregado = input.required<boolean>();
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly entradas = entradasInvalidasDoComponente(this.edicao?.entradasInvalidas);
  private readonly rotulos = inject(RotulosDoCatalogo);
  protected readonly manterValorInvalido = !!inject(EntradasInvalidasDaRetificacao, {
    optional: true,
  });
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  private readonly injetor = inject(Injector);
  private readonly catalogoDeBancas = inject(CatalogoDeBancas);
  protected readonly documento = this.edicao.documento;
  protected readonly reservas = this.edicao.reservas;
  protected readonly lugar = computed<Lugar>(() => {
    const fase = this.fase();
    return fase
      ? { tipo: 'fase', chave: fase.chave }
      : { tipo: 'etapa', chave: this.etapa()?.chave ?? '' };
  });
  protected readonly lugarDoMotivo = computed(() => {
    const fase = this.fase();
    return fase ? { faseChave: fase.chave } : { etapaChave: this.etapa()?.chave ?? '' };
  });
  protected readonly nome = computed(
    () =>
      this.fase()?.tipoFaseNome?.trim() ||
      this.etapa()?.nome?.trim() ||
      this.etapa()?.tipoEtapaNome?.trim() ||
      FASE_SEM_NOME_INFORMADO,
  );
  protected readonly id = computed(() => `retificacao-${this.lugar().tipo}-${this.lugar().chave}`);
  protected readonly idDoAvisoDaConsulta = computed(() =>
    this.somenteConsulta() ? this.id() + '-aviso-da-consulta' : null,
  );
  protected readonly bancas = computed(() =>
    (this.fase()?.bancasRequeridas ?? this.etapa()?.bancas ?? []).map(bancaParaModelo),
  );
  protected readonly tipos = computed(() =>
    this.catalogoDeBancas.bancas().map((tipo) => ({
      ...tipo,
      id: tipo.codigo.codigo,
      rotulo: tipo.codigo.rotulo,
    })),
  );
  protected readonly nomesDosTipos = this.rotulos.mapa;
  protected readonly nomeDoCatalogo = nomeDoCatalogo;
  protected readonly tomadas = computed(() => {
    const documento = this.documento();
    return documento
      ? chavesTomadas(documento, chavesDoDocumento(documento), this.edicao.reservas() ?? undefined)
      : new Set<string>();
  });
  protected readonly escolhidos = computed(() => {
    const documento = this.documento();
    return documento
      ? motivosDoLugar(documento, this.lugarDoMotivo()).flatMap<MotivoNoDocumento>((motivo) => {
          if (motivo.faseChave)
            return [{ ...motivo, faseChave: motivo.faseChave, etapaChave: undefined }];
          if (motivo.etapaChave)
            return [{ ...motivo, etapaChave: motivo.etapaChave, faseChave: undefined }];
          return [];
        })
      : [];
  });
  protected readonly rotuloDoTipo = computed(
    () => (codigo: string) =>
      this.documento()?.motivosDeDecisao?.find((motivo) => motivo.tipoDeDecisaoCodigo === codigo)
        ?.tipoDeDecisaoCodigoRotulo ?? '',
  );
  protected readonly formularios = computed(() =>
    (this.documento()?.formularios ?? []).map((formulario) => ({
      codigo: formulario.codigo,
      rotulo: nomeDoFormulario(formulario.titulo),
    })),
  );
  protected readonly parametros = parametros;
  protected readonly leitura = leitura;
  protected readonly recusasDoDestino = recusasDoDestino;
  protected readonly recusasDoTipo = (recusas: readonly RecusaOrdenada[]) =>
    recusasDoDestino(recusas, 'tipo');
  protected readonly recusasDaBanca = computed(
    () =>
      new Map(
        [...this.recusasPorBanca()].map(([chave, recusas]) => [
          chave,
          recusasDoDestino(recusas, 'banca'),
        ]),
      ),
  );

  protected recusasDaRegra(recusas: readonly RecusaOrdenada[]): RecusasDaBancaPorCampo {
    return Object.fromEntries(
      CAMPOS_DE_DELIBERACAO.map((campo) => [
        campo,
        recusasDoDestino(recusas, `deliberacao-${campo}`),
      ]),
    );
  }

  protected readonly conferencia = computed(
    () => this.etapa()?.carater === CaraterDaEtapa.CONFERENCIA,
  );
  constructor() {
    effect(() =>
      this.rotulos.adicionar(
        this.tipos().map((tipo) => ({ codigo: tipo.id, rotulo: tipo.rotulo })),
      ),
    );
  }

  protected tipoDisponivel(codigo: string): boolean {
    return this.tipos().some((tipo) => tipo.id === codigo);
  }

  protected somenteConsulta(): boolean {
    const chave = this.fase()?.chave ?? this.etapa()?.faseChave ?? '';
    return faseEmConsulta(this.andamento, chave, this.edicao.base()?.documento);
  }

  protected mensagemDaConsulta(): string {
    const chave = this.fase()?.chave ?? this.etapa()?.faseChave ?? '';
    return mensagemDaFaseEmConsulta(this.andamento, chave);
  }

  protected atualizarLista(novas: readonly BancaDeclarada[]): void {
    if (this.somenteConsulta()) return;
    const anteriores = this.bancas();
    const retirada = anteriores.find(
      (banca) => !novas.some((nova) => nova.identificadorLocal === banca.identificadorLocal),
    );
    const incluida = novas.find(
      (banca) =>
        !anteriores.some((anterior) => anterior.identificadorLocal === banca.identificadorLocal),
    );
    this.atualizarBancas(retirada, incluida);
  }

  private atualizarBancas(retirada?: BancaDeclarada, incluida?: BancaDeclarada): void {
    if (retirada)
      this.edicao.aplicar((documento) =>
        removerBanca(documento, this.lugar(), retirada.identificadorLocal),
      );
    if (incluida) this.incluir(incluida);
  }

  private incluir(banca: BancaDeclarada): void {
    const reservas = this.edicao.reservas();
    if (reservas)
      this.edicao.aplicar((documento) =>
        incluirBanca(documento, this.lugar(), banca.tipoBancaId, {
          ...reservas,
          chaveSolicitada: banca.identificadorLocal,
        }),
      );
  }

  protected alterar(banca: BancaDeclarada, valor: BancaDeclarada): void {
    if (this.somenteConsulta()) return;
    this.edicao.aplicar((documento) =>
      alterarBanca(documento, this.lugar(), banca.identificadorLocal, (atual) =>
        this.bancaAtualizada(atual, valor),
      ),
    );
  }

  private bancaAtualizada(atual: Parameters<typeof bancaParaDocumento>[0], valor: BancaDeclarada) {
    const resultado = bancaParaDocumento(atual, valor);
    if (atual.consequenciaDaAusencia === resultado.consequenciaDaAusencia) return resultado;
    const { consequenciaDaAusenciaRotulo: anterior, ...restante } = resultado;
    void anterior;
    return valor.consequenciaDaAusencia
      ? { ...restante, consequenciaDaAusenciaRotulo: valor.consequenciaDaAusencia.rotulo }
      : restante;
  }

  protected editarComposicao(chave: string, edicao: Parameters<typeof alterarBanca>[3]): void {
    if (this.somenteConsulta()) return;
    this.edicao.aplicar((documento) => alterarBanca(documento, this.lugar(), chave, edicao));
  }

  protected mudarTipo(banca: BancaDeclarada, evento: Event): void {
    if (this.somenteConsulta()) return;
    this.alterar(banca, { ...banca, tipoBancaId: (evento.target as HTMLSelectElement).value });
    focarAposRenderizar(this.injetor, `${this.id()}-tipo-${banca.identificadorLocal}`);
  }

  protected escolher(motivo: MotivoNoDocumento): void {
    if (this.somenteConsulta()) return;
    const novo = motivoDoDocumento(motivo);
    if (novo)
      this.edicao.aplicar((documento) => {
        const resultado = escolherMotivo(documento, novo);
        return resultado.escolhido ? resultado.documento : documento;
      });
  }

  protected retirar(motivo: IdentidadeDoMotivo): void {
    if (this.somenteConsulta()) return;
    this.edicao.aplicar((documento) => retirarMotivo(documento, motivo));
  }

  protected mudarRecurso(posicao: number, alteracao: AlteracaoDosParametros): void {
    if (this.somenteConsulta()) return;
    if (this.registrarPrazoInvalido(posicao, alteracao)) return;
    if (alteracao.campo === 'admiteInstanciaSuperior' && !alteracao.valor)
      this.entradas.limpar(this.idDoPrazo(posicao, 'prazoSegundaInstanciaValor'));
    this.editarRecurso(posicao, (recurso) => alterarRecurso(recurso, alteracao));
  }

  private registrarPrazoInvalido(posicao: number, alteracao: AlteracaoDosParametros): boolean {
    if (alteracao.campo !== 'prazoValor' && alteracao.campo !== 'prazoSegundaInstanciaValor')
      return false;
    const id = this.idDoPrazo(posicao, alteracao.campo);
    if (!entradaNumericaInvalida(alteracao)) {
      this.entradas.limpar(id);
      return false;
    }
    this.entradas.marcar(id, 'Informe um número com até quatro casas decimais para o prazo.');
    return true;
  }

  protected retirarPrazo(posicao: number): void {
    this.entradas.limpar(this.idDoPrazo(posicao, 'prazoSegundaInstanciaValor'));
    this.editarRecurso(posicao, retirarPrazo);
  }

  private idDoPrazo(posicao: number, campo: 'prazoValor' | 'prazoSegundaInstanciaValor'): string {
    const prefixo = `${this.id()}-recurso${this.fase() ? '' : `-${posicao}`}`;
    const ids = idsDosParametros(prefixo);
    return campo === 'prazoValor'
      ? ids.prazoDeInterposicao.valor
      : ids.prazoDaSegundaInstancia.valor;
  }

  private editarRecurso(
    posicao: number,
    alterar: (
      recurso: DocumentoDaConfiguracaoPropriedadesDoRecurso,
    ) => DocumentoDaConfiguracaoPropriedadesDoRecurso,
  ): void {
    if (this.somenteConsulta()) return;
    const lugar = this.lugar();
    this.edicao.aplicar((documento) =>
      lugar.tipo === 'fase'
        ? alterarParametrosDoRecursoDaFase(documento, lugar.chave, alterar)
        : alterarParametrosDoRecursoDaEtapa(documento, lugar.chave, posicao, alterar),
    );
  }
}
