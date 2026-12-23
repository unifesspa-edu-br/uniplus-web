import { Injectable, computed } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import type { DataDigitada } from './data-digitada.directive';
import type { FaltaDoCampo } from './falta-do-campo';
import type { DadosDoAtoRequest } from '@uniplus/shared-data/selecao';
import type { WizardDraft } from '../wizard/processo-seletivo.models';
import { instanteEmUtc } from '../wizard/documento/instante-em-utc';
import {
  CAMPOS_DO_ATO,
  comoDadosDoAto,
  excessoDeComprimento,
  faltaDoAnoDoAto,
  faltaDoCampoDoAto,
  numeroDoPedido,
} from '../wizard/passos/revisao/comando-de-publicacao';

type Ato = WizardDraft['publicacao']['ato'];
const EXCESSO_DO_MOTIVO = 'O motivo passa de 1000 caracteres, que é o limite do registro.';
export const LIMITE_DO_MOTIVO = 1000;

@Injectable()
export class AtoDaRetificacaoEmEdicao {
  readonly formulario = new FormGroup({
    motivo: new FormControl('', { nonNullable: true }),
    numero: new FormControl('', { nonNullable: true }),
    periodoInscricaoInicio: new FormControl<DataDigitada>(
      { texto: '', incompleta: false },
      { nonNullable: true },
    ),
    periodoInscricaoFim: new FormControl<DataDigitada>(
      { texto: '', incompleta: false },
      { nonNullable: true },
    ),
    ato: new FormGroup({
      tipoAtoCodigo: new FormControl('', { nonNullable: true }),
      orgao: new FormControl('', { nonNullable: true }),
      serie: new FormControl('', { nonNullable: true }),
      ano: new FormControl('', { nonNullable: true }),
      dataDoAto: new FormControl<DataDigitada>(
        { texto: '', incompleta: false },
        { nonNullable: true },
      ),
      assinante: new FormControl('', { nonNullable: true }),
    }),
  });
  private readonly valor = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );
  readonly ato = computed<Ato>(() => ({
    ...this.valor().ato,
    dataDoAto: this.valor().ato.dataDoAto.texto,
  }));
  readonly faltaOAno = computed(() => faltaDoAnoDoAto(this.ato().ano) !== null);
  readonly motivoNormalizado = computed(() => normalizarMotivo(this.valor().motivo));
  readonly comprimentoDoMotivo = computed(() => this.motivoNormalizado().length);
  readonly periodoPreenchido = computed(() =>
    [this.valor().periodoInscricaoInicio, this.valor().periodoInscricaoFim].some(
      (valor) => valor.incompleta || valor.texto !== '',
    ),
  );
  readonly preenchido = computed(
    () =>
      this.valor().ato.dataDoAto.incompleta ||
      this.valor().periodoInscricaoInicio.incompleta ||
      this.valor().periodoInscricaoFim.incompleta ||
      !!this.valor().periodoInscricaoInicio.texto ||
      !!this.valor().periodoInscricaoFim.texto ||
      [this.valor().motivo, this.valor().numero, ...Object.values(this.ato())].some(
        (valor) => valor.length > 0,
      ),
  );
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...faltasDoMotivo(this.valor().motivo),
    ...faltasDoNumero(this.valor().numero),
    ...(
      ['tipoAtoCodigo', ...CAMPOS_DO_ATO.filter((campo) => campo !== 'tipoAtoCodigo')] as const
    ).flatMap((campo) => this.faltasDoCampo(campo)),
  ]);

  private faltasDoCampo(campo: keyof Ato): FaltaDoCampo[] {
    if (campo === 'dataDoAto' && this.valor().ato.dataDoAto.incompleta)
      return [
        { campo: 'ato.dataDoAto', mensagem: 'Complete a data do ato.', mostraAntesDoEnvio: true },
      ];
    return faltasDoCampoDoAto(campo, this.ato()[campo]);
  }

  declaracao(): { motivo: string; ato: DadosDoAtoRequest; numero?: string } {
    return {
      motivo: this.motivoNormalizado(),
      ato: comoDadosDoAto(this.ato()),
      ...numeroDoPedido(this.valor().numero),
    };
  }

  periodo() {
    const inicio = instanteEmUtc(this.valor().periodoInscricaoInicio.texto);
    const fim = instanteEmUtc(this.valor().periodoInscricaoFim.texto);
    return {
      ...(inicio ? { periodoInscricaoInicio: inicio } : {}),
      ...(fim ? { periodoInscricaoFim: fim } : {}),
    };
  }

  faltasDoPeriodo(): FaltaDoCampo[] {
    return (['periodoInscricaoInicio', 'periodoInscricaoFim'] as const).flatMap((campo) => {
      const valor = this.valor()[campo];
      return valor.incompleta || !instanteEmUtc(valor.texto)
        ? [{ campo, mensagem: 'Informe a data e a hora.', mostraAntesDoEnvio: false }]
        : [];
    });
  }

  voltarADataDoAtoCompleta(): void {
    const controle = this.formulario.controls.ato.controls.dataDoAto;
    controle.setValue({ ...controle.value, incompleta: false });
  }

  limpar(): void {
    this.formulario.reset();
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
