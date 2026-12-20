import { montarPagina } from '../../../processo-seletivo.page.testing';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';

/** A situação de um processo ainda em rascunho, como a API a devolve. */
export const SITUACAO_RASCUNHO = {
  codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
  rotulo: 'Rascunho',
};

/** A situação de um processo publicado, que só se consulta. */
export const SITUACAO_PUBLICADO = {
  codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
  rotulo: 'Publicado',
};

export const PROBLEMA = {
  type: 'https://exemplo.org/erro',
  title: 'Validação',
  status: 422,
  code: 'validacao',
  traceId: 't',
  errors: [
    {
      field: 'provaPresencial.municipios',
      code: 'ProvaPresencial.SemMunicipio',
      message: 'Confira a lista.',
    },
    {
      field: 'provaPresencial.municipios.0',
      code: 'ProvaPresencial.MunicipioInvalido',
      message: 'Confira o município.',
    },
  ],
};

export function preparar(salvando: boolean) {
  const montagem = montarPagina();
  montagem.store.goTo(10);
  montagem.store.patchObjectSection('provaPresencial', {
    temProvaPresencial: true,
    municipios: [{ codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' }],
  });
  montagem.fixture.debugElement.injector.get(RecusasDaPublicacao).registrar(PROBLEMA, 'Recusada');
  montagem.store.salvando.set(salvando);
  montagem.fixture.detectChanges();
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  const passo = pagina.querySelector('sel-step-prova-presencial') as HTMLElement;
  return { ...montagem, pagina, passo };
}
