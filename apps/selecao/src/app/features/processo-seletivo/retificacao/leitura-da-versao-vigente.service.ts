import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  problemaInesperado,
  tituloDaFalhaParaExibir,
  isApiOk,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  ProcessosSeletivosApi,
  RetificacaoDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
  type AndamentoFasesDto,
  type DocumentoDaConfiguracao,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

import type { FalhaLocalDaRetificacao } from './falha-local-da-retificacao';
import { motivoDaFalhaDeLeitura } from '../editor/motivo-da-falha-de-leitura';
import { ehIdentificadorDoProcesso } from '../identificador-do-processo';
import { LeiturasEmOrdem } from '../leitura';
import type { MotivoFalhaDeLeitura } from '../wizard/processo-seletivo.models';
import { RetificacaoEmEdicao, type ResultadoDaTrocaDeBase } from './retificacao-em-edicao';
import { versaoBaseDaResposta, type VersaoBaseDaRetificacao } from './versao-base-da-retificacao';
import { faseEmConsulta } from './consulta-da-fase';

/** Onde a leitura da versão vigente está, e o que a página deve fazer em cada caso. */
export type EstadoDaLeituraDaVersaoVigente =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'falha'; readonly motivo: MotivoFalhaDeLeitura; readonly mensagem: string }
  | { readonly estado: 'voltarAConsulta' }
  | { readonly estado: 'aberta'; readonly processo: ProcessoSeletivoDto };

export type ResultadoDaReleitura =
  | ({ readonly resultado: 'versaoTrocada' } & ResultadoDaTrocaDeBase)
  | { readonly resultado: 'naoSeRetificaMais' }
  | { readonly resultado: 'falha'; readonly problema: ProblemDetails | FalhaLocalDaRetificacao }
  | { readonly resultado: 'descartada' };

/** Só o processo nestas situações se retifica; qualquer outra volta à consulta. */
const SITUACOES_QUE_ADMITEM_RETIFICACAO: readonly SituacaoDoProcessoSeletivoCodigo[] = [
  SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
];

type ResultadoDaBusca =
  | {
      resultado: 'base';
      processo: ProcessoSeletivoDto;
      base: VersaoBaseDaRetificacao;
      andamento: AndamentoFasesDto;
    }
  | { resultado: 'naoSeRetifica' }
  | { resultado: 'falha'; problema: ProblemDetails | FalhaLocalDaRetificacao };

/**
 * Lê o que a retificação precisa para abrir: a situação do processo e a configuração da versão
 * vigente, juntas. Só leitura; nada é gravado. Cada leitura carimba a sua vez, e a resposta de uma
 * leitura superada, por troca de processo ou nova tentativa, é descartada.
 */
@Injectable()
export class LeituraDaVersaoVigente {
  private readonly processosApi = inject(ProcessosSeletivosApi);
  private readonly retificacaoApi = inject(RetificacaoDoProcessoApi);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly ordem = new LeiturasEmOrdem();
  private idAtual: string | null = null;

  private readonly _estado = signal<EstadoDaLeituraDaVersaoVigente>({ estado: 'lendo' });
  readonly estado = this._estado.asReadonly();
  private readonly andamento = signal<
    ReadonlyMap<string, AndamentoFasesDto['fases'][number]['andamento']['codigo']>
  >(new Map());
  readonly andamentoDasFases = this.andamento.asReadonly();

  faseConcluida(chave: string): boolean {
    return codigoDaFaseConcluida(this.andamento().get(chave));
  }

  andamentoConhecido(chave: string): boolean {
    return this.andamento().has(chave);
  }

  private guardarAndamento(dto: AndamentoFasesDto): void {
    this.andamento.set(new Map(dto.fases.map((fase) => [fase.chave, fase.andamento.codigo])));
  }

  async ler(id: string): Promise<void> {
    const vigente = this.ordem.iniciar();
    this.idAtual = id;
    this.edicao.fechar();
    this.andamento.set(new Map());
    if (!ehIdentificadorDoProcesso(id)) {
      this._estado.set(this.falhaDeEndereco());
      return;
    }
    this._estado.set({ estado: 'lendo' });
    const resultado = await this.buscar(id);
    if (vigente()) this._estado.set(this.desfechoDe(resultado));
  }

  async relerVersaoAtual(): Promise<ResultadoDaReleitura> {
    const id = this.idAtual;
    if (id === null || this.estado().estado !== 'aberta') return { resultado: 'descartada' };
    const vigente = this.ordem.iniciar();
    const resultado = await this.buscar(id);
    if (!vigente()) return { resultado: 'descartada' };
    return this.desfechoDaReleitura(resultado);
  }

  private desfechoDaReleitura(resultado: ResultadoDaBusca): ResultadoDaReleitura {
    if (resultado.resultado === 'falha') return resultado;
    if (resultado.resultado === 'naoSeRetifica') return { resultado: 'naoSeRetificaMais' };
    const andamento = andamentoParaConsulta(resultado.andamento);
    const troca = this.edicao.trocarBase(
      resultado.base,
      (chave) => !faseEmConsulta(andamento, chave),
    );
    this.guardarAndamento(resultado.andamento);
    this._estado.set({ estado: 'aberta', processo: resultado.processo });
    return { resultado: 'versaoTrocada', ...troca };
  }

  /** Repete a leitura do processo em tela. */
  async recarregar(): Promise<void> {
    if (this.idAtual !== null) await this.ler(this.idAtual);
  }

  private async buscar(id: string): Promise<ResultadoDaBusca> {
    const [situacao, configuracao, andamento] = await Promise.all([
      firstValueFrom(this.processosApi.obter(id)),
      firstValueFrom(this.retificacaoApi.lerConfiguracaoDaVersao(id)),
      firstValueFrom(this.processosApi.obterAndamentoDasFases(id)),
    ]);
    return conferir(id, situacao, configuracao, andamento);
  }

  private desfechoDe(resultado: ResultadoDaBusca): EstadoDaLeituraDaVersaoVigente {
    if (resultado.resultado === 'falha') return this.falhaDe(resultado.problema);
    if (resultado.resultado === 'naoSeRetifica') return { estado: 'voltarAConsulta' };
    this.edicao.abrir(resultado.base);
    this.guardarAndamento(resultado.andamento);
    return { estado: 'aberta', processo: resultado.processo };
  }

  private falhaDeEndereco(): EstadoDaLeituraDaVersaoVigente {
    return {
      estado: 'falha',
      motivo: 'idInvalido',
      mensagem: 'O endereço não aponta para um identificador de processo válido.',
    };
  }

  private falhaDe(
    problema: ProblemDetails | FalhaLocalDaRetificacao,
  ): EstadoDaLeituraDaVersaoVigente {
    if ('origem' in problema)
      return { estado: 'falha', motivo: 'falhaTemporaria', mensagem: problema.mensagem };
    return {
      estado: 'falha',
      motivo: motivoDaFalhaDeLeitura(problema.status),
      mensagem: tituloDaFalhaParaExibir(problema),
    };
  }
}

function codigoDaFaseConcluida(codigo: string | undefined): boolean {
  return codigo === 'CONCLUIDA';
}

function andamentoParaConsulta(andamento: AndamentoFasesDto) {
  const fases = andamento.fases;
  return {
    andamentoConhecido: (chave: string) => fases.some((fase) => fase.chave === chave),
    faseConcluida: (chave: string) =>
      !fases.some((fase) => fase.chave === chave && !codigoDaFaseConcluida(fase.andamento.codigo)),
  };
}

function conferir(
  id: string,
  situacao: ApiResult<ProcessoSeletivoDto>,
  configuracao: ApiResult<DocumentoDaConfiguracao>,
  andamento: ApiResult<AndamentoFasesDto>,
): ResultadoDaBusca {
  if (!isApiOk(situacao)) return { resultado: 'falha', problema: situacao.problem };
  if (!isApiOk(andamento)) return { resultado: 'falha', problema: andamento.problem };
  if (!SITUACOES_QUE_ADMITEM_RETIFICACAO.includes(situacao.data.situacao.codigo))
    return { resultado: 'naoSeRetifica' };
  if (!isApiOk(configuracao)) return { resultado: 'falha', problema: configuracao.problem };
  return conferirVersao(versaoBaseDaResposta(id, configuracao), situacao.data, andamento.data);
}

function conferirVersao(
  base: VersaoBaseDaRetificacao | null,
  processo: ProcessoSeletivoDto,
  andamento: AndamentoFasesDto,
): ResultadoDaBusca {
  if (!base) return { resultado: 'falha', problema: problemaInesperado(0) };
  if (base.versao !== andamento.numeroDaVersao) return falhaDeVersaoAlterada();
  return { resultado: 'base', processo, base, andamento };
}

function falhaDeVersaoAlterada(): ResultadoDaBusca {
  return {
    resultado: 'falha',
    problema: {
      origem: 'web',
      tipo: 'versao_alterada',
      mensagem: 'A versão mudou durante a leitura. Recarregue a página para tentar novamente.',
    },
  };
}
