import { AbstractControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { criarFormularioDeCampus } from './campi/campus-form';
import { criarFormularioDeCondicao } from './condicoes-atendimento/condicao-atendimento-form';
import { criarFormularioDeCurso } from './cursos/curso-form';
import { criarFormularioDoDescritivo } from './fatos-candidato/fato-candidato-edicao-form';
import { criarFormularioDeFase } from './fases-canonicas/fase-canonica-form';
import { criarFormularioDeInstituicao } from './instituicao/instituicao-form';
import { criarFormularioDeModalidade } from './modalidades/modalidade-form';
import { criarFormularioDeModelo } from './modelos-formulario/modelo-formulario-form';
import { criarFormularioDeMotivo } from './motivos-de-decisao/motivo-de-decisao-form';
import { criarFormularioDeResolucao, criarGrupoDeCriacao } from './pesos-enem/pesos-enem-form';
import { criarFormularioDeRecurso } from './recursos-acessibilidade/recurso-acessibilidade-form';
import { criarFormularioDeReserva } from './reserva-demografica/reserva-demografica-form';
import { criarFormulario as criarFormularioDeTermo } from './termos-consentimento/termo-consentimento-form';
import { criarFormularioDeBanca } from './tipos-banca/tipo-banca-form';
import { criarFormularioDeTipoDeficiencia } from './tipos-deficiencia/tipo-deficiencia-form';
import { criarFormularioDeTipoDocumento } from './tipos-documento/tipo-documento-form';
import { criarFormularioDeEtapa } from './tipos-etapa/tipo-etapa-form';
import { criarFormularioDeTipoProcesso } from './tipos-processo/tipo-processo-form';
import { criarFormularioDeUnidade } from './unidades/unidade-form';

interface Formulario {
  readonly get: (caminho: string) => AbstractControl | null;
}

/** Cada formulário que apara o texto no envio, com os campos de texto obrigatórios que apara. */
const CASOS: ReadonlyArray<readonly [string, () => Formulario, readonly string[]]> = [
  ['campus', criarFormularioDeCampus, ['sigla', 'nome']],
  ['condição de atendimento', criarFormularioDeCondicao, ['nome']],
  ['curso', criarFormularioDeCurso, ['nome', 'grau', 'nivelEnsino']],
  ['descritivo do fato', criarFormularioDoDescritivo, ['nome', 'descricao']],
  ['fase canônica', criarFormularioDeFase, ['nome']],
  ['instituição', criarFormularioDeInstituicao, ['codigoEmec', 'nome', 'sigla']],
  ['modalidade', criarFormularioDeModalidade, ['nome']],
  ['modelo de formulário', criarFormularioDeModelo, ['nome']],
  ['motivo de decisão', criarFormularioDeMotivo, ['descricao']],
  ['pesos do Enem (lote)', criarFormularioDeResolucao, ['resolucao', 'baseLegalGlobal']],
  [
    'pesos do Enem (grupo)',
    () => criarGrupoDeCriacao({ codigo: 'GRUPO', rotulo: 'Grupo de teste' }, []),
    ['baseLegal'],
  ],
  ['recurso de acessibilidade', criarFormularioDeRecurso, ['nome']],
  ['reserva demográfica', criarFormularioDeReserva, ['censoReferencia', 'baseLegal']],
  ['termo de consentimento', criarFormularioDeTermo, ['nome']],
  ['tipo de banca', criarFormularioDeBanca, ['nome']],
  ['tipo de deficiência', criarFormularioDeTipoDeficiencia, ['nome']],
  ['tipo de documento', criarFormularioDeTipoDocumento, ['nome', 'finalidadeTratamento']],
  ['tipo de etapa', criarFormularioDeEtapa, ['nome']],
  ['tipo de processo', criarFormularioDeTipoProcesso, ['nome']],
  ['unidade', criarFormularioDeUnidade, ['nome', 'slug', 'sigla', 'codigo']],
];

describe('campos de texto obrigatórios com só espaços', () => {
  it.each(CASOS)('%s marca como obrigatório o texto só de espaços', (_nome, criar, campos) => {
    const formulario = criar();
    const resultado = campos.map((campo) => {
      const controle = formulario.get(campo);
      controle?.setValue('   ');
      return [campo, controle?.errors?.['required'] === true];
    });

    expect(resultado).toEqual(campos.map((campo) => [campo, true]));
  });
});
