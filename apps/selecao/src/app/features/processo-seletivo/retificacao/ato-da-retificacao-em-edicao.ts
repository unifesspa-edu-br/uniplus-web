import { Injectable, computed, signal } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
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
type Falta = Pick<RecusaDoProblema, 'campo' | 'mensagem'>;
const EXCESSO_DO_MOTIVO = 'O motivo passa de 1000 caracteres, que é o limite do registro.';

@Injectable()
export class AtoDaRetificacaoEmEdicao {
  readonly motivo = signal('');
  readonly numero = signal('');
  readonly tipoAtoCodigo = signal('');
  readonly orgao = signal('');
  readonly serie = signal('');
  readonly ano = signal('');
  readonly dataDoAto = signal('');
  readonly assinante = signal('');
  readonly ato = computed<Ato>(() => ({
    tipoAtoCodigo: this.tipoAtoCodigo(),
    orgao: this.orgao(),
    serie: this.serie(),
    ano: this.ano(),
    dataDoAto: this.dataDoAto(),
    assinante: this.assinante(),
  }));
  readonly comprimentoDoMotivo = computed(() => this.motivo().trim().normalize('NFC').length);
  readonly preenchido = computed(() =>
    [this.motivo(), this.numero(), ...Object.values(this.ato())].some((valor) => valor.length > 0),
  );
  readonly faltas = computed<readonly Falta[]>(() => [
    ...faltasDoMotivo(this.motivo()),
    ...faltasDoNumero(this.numero()),
    ...CAMPOS_DO_ATO.flatMap((campo) => faltasDoCampoDoAto(campo, this.ato()[campo])),
  ]);

  declaracao(): { motivo: string; ato: DadosDoAtoRequest; numero?: string } {
    return {
      motivo: this.motivo().trim().normalize('NFC'),
      ato: comoDadosDoAto(this.ato()),
      ...numeroDoPedido(this.numero()),
    };
  }

  limpar(): void {
    this.motivo.set('');
    this.numero.set('');
    for (const campo of CAMPOS_DO_ATO) this[campo].set('');
  }
}

function faltasDoMotivo(motivo: string): Falta[] {
  const comprimento = motivo.trim().normalize('NFC').length;
  if (comprimento === 0) return [{ campo: 'motivo', mensagem: 'Informe o motivo da retificação.' }];
  const mensagem = excessoDoMotivo(motivo);
  return mensagem === null ? [] : [{ campo: 'motivo', mensagem }];
}

export function excessoDoMotivo(motivo: string): string | null {
  return motivo.trim().normalize('NFC').length > 1000 ? EXCESSO_DO_MOTIVO : null;
}

function faltasDoNumero(numero: string): Falta[] {
  const mensagem = excessoDeComprimento('numero', numero);
  return mensagem === null ? [] : [{ campo: 'numero', mensagem }];
}

function faltasDoCampoDoAto(campo: keyof Ato, valor: string): Falta[] {
  return [faltaDoCampoDoAto(campo, valor), excessoDeComprimento(campo, valor)]
    .filter((mensagem): mensagem is string => mensagem !== null)
    .map((mensagem) => ({ campo: `ato.${campo}`, mensagem }));
}
