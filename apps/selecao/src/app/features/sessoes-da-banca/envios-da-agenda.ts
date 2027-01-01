import { Injectable } from '@angular/core';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import type {
  FormaDaSessaoDto,
  InformarLinksDaSessaoRequest,
  LocalDaBancaDeAvaliacao,
  PedidoDeAgendamentoDto,
  PedidoDeAlteracaoDto,
  PedidoDeInclusaoDto,
  PedidoDePresencasDto,
  PedidoDeFaltasDto,
  SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

import type { PessoaMarcada } from './marcacao-de-pessoas';

export interface AlvoDoAgendamento {
  readonly chamada: number;
  readonly chamadaId: string;
  readonly forma: FormaDaSessaoDto;
  readonly primeiroDiaPermitido?: string;
  readonly pessoas: readonly PessoaMarcada[];
}

export interface AgendamentoEnviado {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDoAgendamento;
  readonly pedido: PedidoDeAgendamentoDto;
}

export interface AlvoDaInclusao {
  readonly sessao: SessaoAgendadaDto;
  readonly periodo: string;
  readonly pessoas: readonly PessoaMarcada[];
}

export interface InclusaoEnviada {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDaInclusao;
  readonly pedido: PedidoDeInclusaoDto;
}

export interface AlvoDaAlteracao {
  readonly sessao: SessaoAgendadaDto;
  readonly periodo: string;
}

export interface AlteracaoEnviada {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDaAlteracao;
  readonly pedido: PedidoDeAlteracaoDto;
}

export interface AlvoDoRegistro {
  readonly sessao: SessaoAgendadaDto;
  readonly periodo: string;
}

export interface RegistroEnviado {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDoRegistro;
  readonly pedido: PedidoDePresencasDto;
}

export interface LinksEnviados {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDaAlteracao;
  readonly pedido: InformarLinksDaSessaoRequest;
}

export interface AlvoDasFaltas {
  readonly chamadaId: string;
  readonly pessoas: readonly PessoaMarcada[];
}

export interface FaltasEnviadas {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly alvo: AlvoDasFaltas;
  readonly pedido: PedidoDeFaltasDto;
}

// O diálogo já lista quem está no envio: o aviso não repete nome nem número da inscrição.
function descricaoDaSessaoNova({ length }: readonly PessoaMarcada[]): string {
  return length === 1 ? 'sessão nova com 1 pessoa' : `sessão nova com ${length} pessoas`;
}

/** Um envio por tipo de gravação, repetido com a mesma chave enquanto não houver confirmação. */
@Injectable()
export class EnviosDaAgenda {
  readonly agendamento = new PedidoIncerto<AgendamentoEnviado>(({ alvo }) =>
    descricaoDaSessaoNova(alvo.pessoas),
  );
  readonly inclusao = new PedidoIncerto<InclusaoEnviada>(({ alvo }) => `sessão de ${alvo.periodo}`);

  readonly alteracao = new PedidoIncerto<AlteracaoEnviada>(
    ({ alvo }) => `sessão de ${alvo.periodo}`,
  );
  readonly registro = new PedidoIncerto<RegistroEnviado>(({ alvo }) => `sessão de ${alvo.periodo}`);
  readonly links = new PedidoIncerto<LinksEnviados>(({ alvo }) => `sessão de ${alvo.periodo}`);
  readonly faltas = new PedidoIncerto<FaltasEnviadas>(
    ({ alvo }) =>
      `falta de ${alvo.pessoas.length} ${alvo.pessoas.length === 1 ? 'pessoa' : 'pessoas'}`,
  );
  readonly salas = new PedidoIncerto<{
    local: LocalDaBancaDeAvaliacao;
    sessao: SessaoAgendadaDto;
    periodo: string;
  }>(({ periodo }) => `sessão de ${periodo}`);

  descartar(): void {
    this.agendamento.descartar();
    this.inclusao.descartar();
    this.alteracao.descartar();
    this.registro.descartar();
    this.links.descartar();
    this.faltas.descartar();
    this.salas.descartar();
  }
}
