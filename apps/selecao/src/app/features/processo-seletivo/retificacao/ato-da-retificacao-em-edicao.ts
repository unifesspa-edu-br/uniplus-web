import { Injectable, computed, signal } from '@angular/core';
import type { FaltaDoCampo } from './falta-do-campo';
import type { DadosDoAtoRequest } from '@uniplus/shared-data/selecao';
import type { WizardDraft } from '../wizard/processo-seletivo.models';
import {
  CAMPOS_DO_ATO,
  comoDadosDoAto,
  excessoDeComprimento,
  faltaDoCampoDoAto,
  numeroDoPedido,
} from '../wizard/passos/revisao/comando-de-publicacao';

type Ato = WizardDraft['publicacao']['ato'];
const EXCESSO_DO_MOTIVO = 'O motivo passa de 1000 caracteres, que é o limite do registro.';
export const LIMITE_DO_MOTIVO = 1000;

@Injectable()
export class AtoDaRetificacaoEmEdicao {
  readonly motivo = signal('');
  readonly numero = signal('');
  readonly tipoAtoCodigo = signal('');
  readonly orgao = signal('');
  readonly serie = signal('');
  readonly ano = signal('');
  readonly dataDoAto = signal('');
  readonly dataDoAtoIncompleta = signal(false);
  readonly assinante = signal('');
  readonly ato = computed<Ato>(() => ({
    tipoAtoCodigo: this.tipoAtoCodigo(),
    orgao: this.orgao(),
    serie: this.serie(),
    ano: this.ano(),
    dataDoAto: this.dataDoAto(),
    assinante: this.assinante(),
  }));
  readonly motivoNormalizado = computed(() => normalizarMotivo(this.motivo()));
  readonly comprimentoDoMotivo = computed(() => this.motivoNormalizado().length);
  readonly preenchido = computed(
    () =>
      this.dataDoAtoIncompleta() ||
      [this.motivo(), this.numero(), ...Object.values(this.ato())].some(
        (valor) => valor.length > 0,
      ),
  );
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...faltasDoMotivo(this.motivo()),
    ...faltasDoNumero(this.numero()),
    ...(
      ['tipoAtoCodigo', ...CAMPOS_DO_ATO.filter((campo) => campo !== 'tipoAtoCodigo')] as const
    ).flatMap((campo) => this.faltasDoCampo(campo)),
  ]);

  private faltasDoCampo(campo: keyof Ato): FaltaDoCampo[] {
    if (campo === 'dataDoAto' && this.dataDoAtoIncompleta())
      return [
        { campo: 'ato.dataDoAto', mensagem: 'Complete a data do ato.', mostraAntesDoEnvio: true },
      ];
    return faltasDoCampoDoAto(campo, this.ato()[campo]);
  }

  declaracao(): { motivo: string; ato: DadosDoAtoRequest; numero?: string } {
    return {
      motivo: this.motivoNormalizado(),
      ato: comoDadosDoAto(this.ato()),
      ...numeroDoPedido(this.numero()),
    };
  }

  limpar(): void {
    this.dataDoAtoIncompleta.set(false);
    this.motivo.set('');
    this.numero.set('');
    for (const campo of CAMPOS_DO_ATO) this[campo].set('');
  }
}

function faltasDoMotivo(motivo: string): FaltaDoCampo[] {
  const comprimento = normalizarMotivo(motivo).length;
  if (comprimento === 0)
    return [
      { campo: 'motivo', mensagem: 'Informe o motivo da retificação.', mostraAntesDoEnvio: false },
    ];
  const mensagem = excessoDoMotivo(motivo);
  return mensagem === null ? [] : [{ campo: 'motivo', mensagem, mostraAntesDoEnvio: true }];
}

export function excessoDoMotivo(motivo: string): string | null {
  return normalizarMotivo(motivo).length > LIMITE_DO_MOTIVO ? EXCESSO_DO_MOTIVO : null;
}

function normalizarMotivo(motivo: string): string {
  return motivo.trim().normalize('NFC');
}

function faltasDoNumero(numero: string): FaltaDoCampo[] {
  const mensagem = excessoDeComprimento('numero', numero);
  return mensagem === null ? [] : [{ campo: 'numero', mensagem, mostraAntesDoEnvio: true }];
}

function faltasDoCampoDoAto(campo: keyof Ato, valor: string): FaltaDoCampo[] {
  const falta = faltaDoCampoDoAto(campo, valor);
  const excesso = excessoDeComprimento(campo, valor);
  return [
    ...(falta ? [{ campo: `ato.${campo}`, mensagem: falta, mostraAntesDoEnvio: false }] : []),
    ...(excesso ? [{ campo: `ato.${campo}`, mensagem: excesso, mostraAntesDoEnvio: true }] : []),
  ];
}
