import { FormControl, FormGroup } from '@angular/forms';
import type { PeriodoEAcessoDaSessaoDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { MENSAGEM_DE_DATA_INCOMPLETA } from '@uniplus/shared-ui/components';
import { campoDoInstante, instanteDoCampo } from '@uniplus/shared-utils';

export interface ValoresDaSessao {
  readonly inicio: string;
  readonly termino: string;
  readonly local: string;
  readonly linkDaEntrevista: string;
  readonly linkDaDiscussao: string;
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
    linkDaEntrevista: texto(),
    linkDaDiscussao: texto(),
  });
}

function faltaNoInstante(controle: FormControl<string>, ausente: string): string | undefined {
  if (controle.hasError('incompleta')) return MENSAGEM_DE_DATA_INCOMPLETA;
  return controle.value === '' ? ausente : undefined;
}

/** O que falta preencher; o resto é conferido pelo servidor. */
export function errosDePreenchimento(
  { controls }: FormularioDaSessao,
  presencial: boolean,
): ErrosDaSessao {
  const semLocal = presencial && controls.local.value.trim() === '';
  const erros: ErrosDaSessao = {
    inicio: faltaNoInstante(controls.inicio, 'Informe o início.'),
    termino: faltaNoInstante(controls.termino, 'Informe o término.'),
    local: semLocal ? 'Informe o local.' : undefined,
  };
  return Object.fromEntries(Object.entries(erros).filter(([, erro]) => erro !== undefined));
}

/** Link em branco é omitido: na alteração, o atual é mantido. */
function linksInformados({ linkDaEntrevista, linkDaDiscussao }: ValoresDaSessao) {
  const entrevista = linkDaEntrevista.trim();
  const discussao = linkDaDiscussao.trim();
  return {
    ...(entrevista === '' ? {} : { linkDaEntrevista: entrevista }),
    ...(discussao === '' ? {} : { linkDaDiscussao: discussao }),
  };
}

export function periodoEAcesso(
  valores: ValoresDaSessao,
  presencial: boolean,
): PeriodoEAcessoDaSessaoDto {
  return {
    inicio: instanteDoCampo(valores.inicio) ?? '',
    termino: instanteDoCampo(valores.termino) ?? '',
    ...(presencial ? { local: valores.local.trim() } : linksInformados(valores)),
  };
}

/** O instante que ninguém mudou volta como veio, sem perder o que o campo não mostra. */
function instanteMantido(campo: string, atual: string, novo: string): string {
  return campo === campoDoInstante(atual) ? atual : novo;
}

export function periodoEAcessoAlterados(
  valores: ValoresDaSessao,
  { inicio, termino, forma }: SessaoAgendadaDto,
): PeriodoEAcessoDaSessaoDto {
  const novo = periodoEAcesso(valores, forma.codigo === 'PRESENCIAL');
  return {
    ...novo,
    inicio: instanteMantido(valores.inicio, inicio, novo.inicio),
    termino: instanteMantido(valores.termino, termino, novo.termino),
  };
}

/** O que a sessão seguinte aproveita da anterior; os links nunca. */
export type SugestaoDaProximaSessao = Pick<ValoresDaSessao, 'inicio' | 'termino' | 'local'>;

/** A próxima começa quando a anterior termina, com a mesma duração e no mesmo local. */
export function sugestaoDaProximaSessao({
  inicio,
  termino,
  local = '',
}: PeriodoEAcessoDaSessaoDto): SugestaoDaProximaSessao {
  const fim = Date.parse(termino);
  const fimDaProxima = new Date(fim + (fim - Date.parse(inicio)));
  return {
    inicio: campoDoInstante(termino),
    termino: campoDoInstante(fimDaProxima.toISOString()),
    local,
  };
}

/** O formulário com o que a sessão tem hoje; os links não chegam à tela. */
export function valoresDaSessao({ inicio, termino, local }: SessaoAgendadaDto): ValoresDaSessao {
  return valoresDoPedido({ inicio, termino, local });
}

/** O formulário de um envio que se repete; os links em branco continuam em branco. */
export function valoresDoPedido(pedido: PeriodoEAcessoDaSessaoDto): ValoresDaSessao {
  return {
    inicio: campoDoInstante(pedido.inicio),
    termino: campoDoInstante(pedido.termino),
    local: pedido.local ?? '',
    linkDaEntrevista: pedido.linkDaEntrevista ?? '',
    linkDaDiscussao: pedido.linkDaDiscussao ?? '',
  };
}
