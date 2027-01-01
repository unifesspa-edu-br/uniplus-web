import type { HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import {
  ChaveDeSubstituicao,
  ProblemI18nService,
  coletarPaginas,
  comChave,
  isApiOk,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  MotivosDeDecisaoApi,
  MotivosDoProcessoApi,
  type MotivoDeDecisaoDoProcessoDto,
  type MotivoDeDecisaoDto,
} from '@uniplus/shared-data/selecao';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { bloqueioComMotivo } from '../../../shared/bloqueio-com-motivo';
import { paradaDaEdicaoDoPasso } from '../../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import type { ModoDaSecao } from '../../../shared/modo-da-secao';
import type {
  IdentidadeDoMotivo,
  MotivoNoDocumento,
} from '../../../shared/motivos/motivo-no-documento';
import { FasesNoServidor } from '../../cronograma/servicos/fases-no-servidor.service';
import { queFalharam } from '../../cronograma/catalogos/recarregar-as-que-falharam';
import { MotivosEscolhidosPeloProcesso } from '../../cronograma/servicos/motivos-escolhidos-pelo-processo.service';
import { FaseEmEdicao } from '../fase-em-edicao';
import { idsDoBloqueioDosMotivos } from './ids-do-bloqueio-dos-motivos';
import {
  comoMotivoNoDocumento,
  ehDesfavoravelDaHomologacao,
  escolhidosDaFase,
  idDoEscolhido,
  idNoCadastro,
  TIPO_DA_HOMOLOGACAO,
} from './motivos-escolhidos-da-fase';
import { desfechoDaRecusa, recusaDaEscolha } from './recusa-da-escolha-do-motivo';

type AcaoSobreOMotivo = 'incluir' | 'retirar';

/** A escolha que a pessoa pediu, no processo e na fase que estavam abertos quando ela a pediu. */
interface PedidoDeEscolha {
  readonly processoId: string;
  readonly tipoFaseId: string;
  readonly acao: AcaoSobreOMotivo;
  readonly motivoDeDecisaoId: string;
}

/**
 * Os motivos de decisão que a fase aberta escolhe. A escolha grava na hora, fora do cronograma, e
 * a lista que a tela mostra é sempre a do servidor: depois de cada gravação, dê certo ou não, a
 * escolha do processo é lida de novo. Cada passo da fase tem a sua instância, porque o Cronograma
 * embute um passo por fase.
 */
@Injectable()
export class MotivosDaFaseStore {
  private readonly processo = inject(ProcessoSeletivoStore);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  private readonly fasesNoServidor = inject(FasesNoServidor);
  private readonly escolhaApi = inject(MotivosDoProcessoApi);
  private readonly cadastroApi = inject(MotivosDeDecisaoApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly textos = inject(ProblemI18nService);
  private readonly parada = paradaDaEdicaoDoPasso();
  private readonly doProcesso = inject(MotivosEscolhidosPeloProcesso);

  private readonly processoEFase = computed(() =>
    [this.processo.geracao(), this.faseEmEdicao.faseAberta()].join(' '),
  );
  /** Trocar de processo ou de fase descarta o pedido. */
  private readonly pedidoSemResposta = linkedSignal<string, PedidoDeEscolha | null>({
    source: this.processoEFase,
    computation: () => null,
  });
  /** Uma por processo aberto: a resposta atrasada do anterior não mexe na chave do atual. */
  private readonly chave = computed(() => {
    this.processo.geracao();
    return new ChaveDeSubstituicao();
  });
  private readonly cadastroFalhou = signal<string | null>(null);
  /** As duas listas que as opções esperam, cada uma com a própria falha. */
  private readonly partes = [
    { erro: this.cadastroFalhou, ler: (leitura: number) => this.lerOCadastro(leitura) },
    { erro: this.doProcesso.falha, ler: () => this.doProcesso.reler() },
  ];
  /** A última leitura das duas terminou com falha: a nova tentativa pede só o que falhou. */
  private readonly leituraIncompleta = linkedSignal({
    source: this.processo.geracao,
    computation: () => false,
  });
  private iniciada = false;
  /** Só a leitura mais recente vale: a resposta atrasada de outra não entra na tela. */
  private leituraMaisRecente = 0;

  /** Os motivos de homologação das inscrições do cadastro, desativados inclusive. */
  readonly cadastro = signal<readonly MotivoDeDecisaoDto[]>([]);
  readonly cadastroCarregado = signal(false);
  /** O cadastro e a escolha do processo estão sendo lidos. */
  readonly lendo = signal(false);
  /** A leitura em curso repete uma que falhou, e segue assim até as duas consultas dela terminarem. */
  private readonly repetindoALeitura = signal(false);
  /** Uma gravação, ou a leitura que a segue, está em curso: as caixas ficam desabilitadas. */
  readonly gravando = linkedSignal({ source: this.processo.geracao, computation: () => false });
  /** A gravação terminou e a leitura que a segue ainda não. */
  private readonly conferindoAGravacao = linkedSignal({
    source: this.processo.geracao,
    computation: () => false,
  });
  /** A recusa da última gravação, com a mensagem, o código e a página dele. */
  readonly recusa = linkedSignal<string, RecusaDoCampo | null>({
    source: this.processoEFase,
    computation: () => null,
  });

  readonly falhaDeLeitura = computed(() => this.cadastroFalhou() ?? this.doProcesso.falha());
  /** As opções esperam uma leitura, a da gravação ou a repetida depois de falhar, que a pessoa pode pedir de novo. */
  readonly conferindo = computed(
    () => this.conferindoAGravacao() || (this.lendo() && this.leituraJaFalhou()),
  );

  /** A fase aberta já existe no servidor: só então a escolha de motivo tem onde gravar. */
  readonly faseGravada = computed(() => {
    return this.fasesNoServidor.origens().has(this.faseEmEdicao.faseAberta());
  });

  /** Os motivos que a fase escolheu, como o servidor os tem. */
  readonly escolhidos = computed<readonly MotivoNoDocumento[]>(() => {
    const aberta = this.faseEmEdicao.faseAberta();
    return escolhidosDaFase(this.doProcesso.escolha(), aberta).map((motivo) =>
      comoMotivoNoDocumento(motivo, { faseChave: aberta }),
    );
  });

  /** Os motivos que uma condição da homologação das inscrições pode apontar: os desfavoráveis que a fase escolheu. */
  readonly desfavoraveisDaHomologacao = computed(() =>
    this.escolhidos().filter(ehDesfavoravelDaHomologacao),
  );

  /** O servidor estava ocupado e não atendeu o último pedido: a pessoa pode pedir de novo. */
  readonly podeTentarDeNovo = computed(() => this.pedidoSemResposta() !== null && !this.gravando());

  readonly idBase = computed(() => this.faseEmEdicao.idDaFase('motivos'));
  readonly idsDoBloqueio = computed(() => idsDoBloqueioDosMotivos(this.idBase()));
  private readonly bloqueio = bloqueioComMotivo([
    razaoDaEdicaoParada(this.parada.parada, this.parada.idDoMotivo),
    { ativa: this.gravando, valor: () => this.idsDoBloqueio().gravando },
    {
      ativa: () => Boolean(this.doProcesso.falha()),
      valor: () => this.idsDoBloqueio().falhaDeLeitura,
    },
    { ativa: () => !this.faseGravada(), valor: () => this.idsDoBloqueio().aguardaOCronograma },
    { ativa: () => !this.permissoes.tem(PERMISSAO.selecao.processosConfigurar), valor: null },
  ]);
  readonly idDoAviso = computed(() => (this.processo.emConsulta() ? null : this.bloqueio.motivo()));
  readonly modo = computed<ModoDaSecao>(() => {
    if (this.processo.emConsulta()) return 'consulta';
    if (this.bloqueio.bloqueado()) return 'bloqueado';
    return 'edicao';
  });

  /**
   * Lê o cadastro e a escolha do processo, uma vez. A consulta mostra a cópia gravada no processo
   * e dispensa o cadastro.
   */
  carregar(): void {
    if (this.processo.emConsulta()) this.doProcesso.carregar();
    else if (!this.iniciada) void this.recarregar();
  }

  /** Lê as duas listas de novo. */
  recarregar(): Promise<void> {
    return this.ler(this.partes);
  }

  /** A nova tentativa do aviso. Depois de uma leitura completa, pede as duas listas. */
  tentarALeitura(): Promise<void> {
    return this.ler(this.leituraIncompleta() ? queFalharam(this.partes) : this.partes);
  }

  private async ler(partes: MotivosDaFaseStore['partes']): Promise<void> {
    this.iniciada = true;
    const leitura = ++this.leituraMaisRecente;
    this.repetindoALeitura.set(this.leituraJaFalhou());
    this.lendo.set(true);
    try {
      await Promise.all(partes.map((parte) => parte.ler(leitura)));
    } finally {
      if (leitura === this.leituraMaisRecente) this.terminarDeLer();
    }
  }

  async escolher(motivo: MotivoNoDocumento): Promise<void> {
    const id = idNoCadastro(this.cadastro(), motivo);
    if (id !== null) await this.pedir('incluir', id);
  }

  async retirar(motivo: IdentidadeDoMotivo): Promise<void> {
    const id = idDoEscolhido(this.escolhaDaFase(), motivo);
    if (id !== null) await this.pedir('retirar', id);
  }

  /** Repete o último pedido que o servidor não atendeu por estar ocupado, no mesmo endereço. */
  async tentarDeNovo(): Promise<void> {
    const pedido = this.pedidoSemResposta();
    if (pedido !== null) await this.gravar(pedido);
  }

  /** Pede de novo a leitura que as opções esperam; a que não respondeu deixa de valer. */
  conferirDeNovo(): void {
    if (this.conferindoAGravacao()) void this.doProcesso.reler();
    else if (this.conferindo()) void this.recarregar();
  }

  private async pedir(acao: AcaoSobreOMotivo, motivoDeDecisaoId: string): Promise<void> {
    const processoId = this.processo.processoSeletivoId();
    if (processoId === null) return;
    const tipoFaseId = this.faseEmEdicao.faseAberta();
    await this.gravar({ processoId, tipoFaseId, acao, motivoDeDecisaoId });
  }

  private escolhaDaFase(): readonly MotivoDeDecisaoDoProcessoDto[] {
    return escolhidosDaFase(this.doProcesso.escolha(), this.faseEmEdicao.faseAberta());
  }

  private async lerOCadastro(leitura: number): Promise<void> {
    const geracao = this.processo.geracao();
    const resultado = await firstValueFrom(
      coletarPaginas((cursor) =>
        this.cadastroApi.listar({ tipo: TIPO_DA_HOMOLOGACAO, apenasAtivos: false, cursor }),
      ),
    );
    if (geracao !== this.processo.geracao() || leitura !== this.leituraMaisRecente) return;
    if (isApiOk(resultado)) this.cadastro.set(resultado.data);
    this.cadastroCarregado.set(isApiOk(resultado));
    this.cadastroFalhou.set(
      isApiOk(resultado) ? null : this.textos.resolve(resultado.problem).title,
    );
  }

  private async gravar(pedido: PedidoDeEscolha): Promise<void> {
    if (this.gravando()) return;
    const geracao = this.processo.geracao();
    this.comecarAGravar();
    try {
      const enviar = (contexto: HttpContext) => this.enviar(pedido, contexto);
      const { resultado } = await comChave(this.chave(), pedido, enviar);
      if (geracao !== this.processo.geracao()) return;
      this.registrarAResposta(resultado, pedido);
      this.conferindoAGravacao.set(true);
      await this.doProcesso.reler();
    } finally {
      if (geracao === this.processo.geracao()) this.terminarDeGravar();
    }
  }

  /** A consulta que responde apaga a falha dela, mas a outra da mesma repetição pode ainda faltar. */
  private leituraJaFalhou(): boolean {
    return this.repetindoALeitura() || this.falhaDeLeitura() !== null;
  }

  private terminarDeLer(): void {
    this.lendo.set(false);
    this.repetindoALeitura.set(false);
    this.leituraIncompleta.set(this.falhaDeLeitura() !== null);
  }

  private terminarDeGravar(): void {
    this.gravando.set(false);
    this.conferindoAGravacao.set(false);
  }

  private comecarAGravar(): void {
    this.gravando.set(true);
    this.recusa.set(null);
    this.pedidoSemResposta.set(null);
  }

  private enviar(
    { processoId, tipoFaseId, acao, motivoDeDecisaoId }: PedidoDeEscolha,
    contexto: HttpContext,
  ): Observable<ApiResult<void>> {
    return acao === 'incluir'
      ? this.escolhaApi.incluirNaFase(processoId, tipoFaseId, motivoDeDecisaoId, contexto)
      : this.escolhaApi.retirarDaFase(processoId, tipoFaseId, motivoDeDecisaoId, contexto);
  }

  private registrarAResposta(resultado: ApiResult<void>, pedido: PedidoDeEscolha): void {
    if (isApiOk(resultado) || pedido.tipoFaseId !== this.faseEmEdicao.faseAberta()) return;
    const desfecho = desfechoDaRecusa(resultado);
    if (desfecho === 'ja-estava-como-pedido') return;
    if (desfecho === 'tentar-de-novo') this.pedidoSemResposta.set(pedido);
    this.recusa.set(recusaDaEscolha(resultado, this.textos));
  }
}
