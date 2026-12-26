import { FormControl, FormGroup } from '@angular/forms';
import {
  FormaDaSessaoCodigo,
  type PeriodoELocalDaSessaoDto,
  type SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';
import { MENSAGEM_DE_DATA_INCOMPLETA } from '@uniplus/shared-ui/components';
import { campoDoInstante, instanteDoCampo } from '@uniplus/shared-utils';

export interface ValoresDaSessao {
  readonly inicio: string;
  readonly termino: string;
  readonly local: string;
}

export type CampoDaSessao = keyof ValoresDaSessao;
export type ErrosDaSessao = Partial<Record<CampoDaSessao, string>>;
export type FormularioDaSessao = FormGroup<Record<CampoDaSessao, FormControl<string>>>;

const texto = () => new FormControl('', { nonNullable: true });

export function formularioDaSessao(): FormularioDaSessao {
  return new FormGroup({
    inicio: texto(),
    termino: texto(),
    local: texto(),
  });
}

function faltaNoInstante(controle: FormControl<string>, ausente: string): string | undefined {
  if (controle.hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
  return controle.value === '' ? ausente : undefined;
}

/** O que falta preencher; o resto é conferido pelo servidor. */
export function errosDePreenchimento(
  { controls }: FormularioDaSessao,
  localObrigatorio: boolean,
): ErrosDaSessao {
  const semLocal = localObrigatorio && controls.local.value.trim() === '';
  const erros: ErrosDaSessao = {
    inicio: faltaNoInstante(controls.inicio, 'Informe o início.'),
    termino: faltaNoInstante(controls.termino, 'Informe o término.'),
    local: semLocal ? 'Informe o local.' : undefined,
  };
  return Object.fromEntries(Object.entries(erros).filter(([, erro]) => erro !== undefined));
}

export function periodoELocal(
  valores: ValoresDaSessao,
  presencial: boolean,
): PeriodoELocalDaSessaoDto {
  const local = valores.local.trim();
  return {
    inicio: instanteDoCampo(valores.inicio) ?? '',
    termino: instanteDoCampo(valores.termino) ?? '',
    local: presencial && local ? local : null,
  };
}

/** O instante que ninguém mudou volta como veio, sem perder o que o campo não mostra. */
function instanteMantido(campo: string, atual: string, novo: string): string {
  return campo === campoDoInstante(atual) ? atual : novo;
}

export function periodoELocalAlterados(
  valores: ValoresDaSessao,
  { inicio, termino, forma }: SessaoAgendadaDto,
): PeriodoELocalDaSessaoDto {
  const novo = periodoELocal(valores, forma.codigo === FormaDaSessaoCodigo.PRESENCIAL);
  return {
    ...novo,
    inicio: instanteMantido(valores.inicio, inicio, novo.inicio),
    termino: instanteMantido(valores.termino, termino, novo.termino),
  };
}

/** A próxima começa quando a anterior termina, com a mesma duração e no mesmo local. */
export function sugestaoDaProximaSessao({
  inicio,
  termino,
  local,
}: PeriodoELocalDaSessaoDto): ValoresDaSessao {
  const fim = Date.parse(termino);
  const fimDaProxima = new Date(fim + (fim - Date.parse(inicio)));
  return {
    inicio: campoDoInstante(termino),
    termino: campoDoInstante(fimDaProxima.toISOString()),
    local: local ?? '',
  };
}

/** O formulário com o que a sessão tem hoje. */
export function valoresDaSessao({ inicio, termino, local }: SessaoAgendadaDto): ValoresDaSessao {
  return valoresDoPedido({ inicio, termino, local: local ?? null });
}

/** O formulário de um envio que se repete. */
export function valoresDoPedido(pedido: PeriodoELocalDaSessaoDto): ValoresDaSessao {
  return {
    inicio: campoDoInstante(pedido.inicio),
    termino: campoDoInstante(pedido.termino),
    local: pedido.local ?? '',
  };
}
