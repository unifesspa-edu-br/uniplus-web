import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CalendarioDiasUteisNovoPage } from './calendario-dias-uteis-novo.page';
import { EdicaoDoCalendario } from './edicao-do-calendario';
import {
  abrirPagina,
  controlesDoFormulario,
  enviarPeloBotao,
  ESCRITA_DO_CALENDARIO,
  MARABA,
  type Ferramentas,
  type Municipio,
} from './calendario-dias-uteis.testing';

function campoDoDia(base: Ferramentas, indice: number, campo: string): HTMLElement {
  return base.elemento(
    campo === 'codigo-municipio'
      ? `article.cfg-dia-card:nth-of-type(${indice + 1}) input[role=combobox]`
      : `#${campo}-${indice}`,
  );
}

async function adicionarDia(base: Ferramentas, edicao: EdicaoDoCalendario): Promise<number> {
  base.elemento<HTMLButtonElement>('#cfg-calendario-adicionar-dia').click();
  await base.propagar();
  return edicao.form.controls.diasNaoUteis.length - 1;
}

async function preencherDia(
  base: Ferramentas,
  indice: number,
  abrangencia: string,
  data: string,
): Promise<void> {
  base.escolher(campoDoDia(base, indice, 'abrangencia') as HTMLSelectElement, abrangencia);
  await base.propagar();
  base.escrever(campoDoDia(base, indice, 'data') as HTMLInputElement, data);
  base.escrever(
    campoDoDia(base, indice, 'descricao') as HTMLTextAreaElement,
    'Independência do Brasil',
  );
  await base.propagar();
}

function municipioDoDia(base: Ferramentas, indice: number, municipio: Municipio): Promise<void> {
  return base.buscarMunicipio(
    {
      busca: `article.cfg-dia-card:nth-of-type(${indice + 1}) input[role=combobox]`,
      opcoes: `article.cfg-dia-card:nth-of-type(${indice + 1}) [role=option]`,
    },
    municipio,
  );
}

function acoesDoCalendarioNovo(base: Ferramentas, edicao: EdicaoDoCalendario) {
  return {
    dia: (indice: number, campo: string): HTMLElement => campoDoDia(base, indice, campo),
    adicionarDia: () => adicionarDia(base, edicao),
    preencherDia: (indice: number, abrangencia: string, data: string) =>
      preencherDia(base, indice, abrangencia, data),
    enviar: () => enviarPeloBotao(base, ESCRITA_DO_CALENDARIO),
    municipioDoDia: (indice: number, municipio: Municipio = MARABA) =>
      municipioDoDia(base, indice, municipio),
  };
}

export async function montarNovo() {
  const base = abrirPagina(CalendarioDiasUteisNovoPage);
  const edicao = base.fixture.debugElement.injector.get(EdicaoDoCalendario);
  base.fixture.detectChanges();
  return {
    ...base,
    edicao,
    router: TestBed.inject(Router),
    versao: (): HTMLInputElement => base.elemento('[formcontrolname="versaoDoCalendario"]'),
    ...controlesDoFormulario(base),
    ...acoesDoCalendarioNovo(base, edicao),
  };
}

export type PaginaNova = Awaited<ReturnType<typeof montarNovo>>;

export async function preencherCobertura(pagina: PaginaNova, inicio: string, fim: string) {
  pagina.escrever(pagina.elemento<HTMLInputElement>('#cfg-calendario-inicio-da-cobertura'), inicio);
  pagina.escrever(pagina.elemento<HTMLInputElement>('#cfg-calendario-fim-da-cobertura'), fim);
  await pagina.propagar();
}
