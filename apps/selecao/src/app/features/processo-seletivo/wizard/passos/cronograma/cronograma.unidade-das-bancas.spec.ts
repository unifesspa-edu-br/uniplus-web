import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { UnidadeDto } from '@uniplus/shared-data/organizacao';
import {
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { CatalogoDeUnidadesDoCadastro } from './catalogos/catalogo-de-unidades-do-cadastro.service';
import {
  ID_AVALIACAO,
  PROBLEM_JSON,
  PROCESSO_COM_ETAPA_GRAVADA,
  PROCESSO_ID,
  ROTA_ETAPAS,
  ROTA_FASES,
  ROTA_PROCESSO,
} from './cronograma.testing';
import { etapaDoFormulario } from './cronograma-form';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ROTA_UNIDADES } from './cronograma-unidades.testing';
import { alvosDaRecusaDaEtapa } from './etapa/alvo-da-recusa-da-etapa';
import { UnidadeDasBancasDaEtapaComponent } from './etapa/unidade-das-bancas-da-etapa.component';

const SEM_CONTEUDO = { status: 204, statusText: 'No Content' };
const UNIDADES = [
  { id: 'u-a', sigla: 'UA', nome: 'Unidade A', codigo: 'UA' },
  { id: 'u-b', sigla: 'UB', nome: 'Unidade B', codigo: 'UB' },
] as unknown as UnidadeDto[];

const recusaDeValidacao = {
  title: 'Validação',
  status: 422,
  code: 'uniplus.validacao',
  errors: [
    {
      field: 'etapas[0].unidadeDasBancasId',
      code: 'uniplus.selecao.etapa_processo.unidade_das_bancas_nao_encontrada',
      message: 'A unidade escolhida não existe no cadastro.',
    },
  ],
};

describe('CronogramaPassoComponent: unidade que cuida das bancas da etapa', () => {
  let tela: ContextoDoCronograma;

  usarCronograma((contexto) => (tela = contexto));

  function comEtapaAberta() {
    TestBed.inject(CatalogoDeUnidadesDoCadastro).unidades.set(UNIDADES);
    tela.comFaseAjustada(ID_AVALIACAO, { unidadeResponsavelId: 'u-a' });
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
    return tela.cronograma.etapas.at(0);
  }

  const campo = () => tela.nativo.querySelector('sel-unidade-das-bancas-da-etapa');
  const texto = () => campo()?.textContent?.replace(/\s+/g, ' ') ?? '';
  const escolher = (id: string) => {
    tela.elementoDaTela
      .query(By.directive(UnidadeDasBancasDaEtapaComponent))
      .query(By.css('ui-combobox'))
      .triggerEventHandler('valueChange', id);
    tela.detectar();
  };

  it('diz que a unidade da fase cuida das bancas enquanto a etapa não escolhe outra', () => {
    comEtapaAberta();

    expect(texto()).toContain('a unidade da fase cuida das bancas: UA — Unidade A.');
    expect(texto()).not.toContain('precisa de permissão');
  });

  it('oferece o cadastro pela sigla e pelo nome, e a opção de não informar', () => {
    comEtapaAberta();

    campo()?.querySelector('input')?.dispatchEvent(new Event('focus'));
    campo()?.querySelector('input')?.click();
    tela.detectar();

    const opcoes = [...(campo()?.querySelectorAll('[role="option"]') ?? [])].map((opcao) =>
      opcao.textContent?.trim(),
    );
    expect(opcoes).toEqual(['Nenhuma: vale a unidade da fase', 'UA — Unidade A', 'UB — Unidade B']);
  });

  it('avisa sobre a permissão ao escolher outra unidade, e volta a ficar sem unidade', () => {
    const etapa = comEtapaAberta();

    escolher('u-b');
    expect(etapa.controls.unidadeDasBancasId.value).toBe('u-b');
    expect(texto()).toContain('precisa de permissão na unidade nova');

    escolher('');
    expect(etapa.controls.unidadeDasBancasId.value).toBeNull();
    expect(texto()).not.toContain('precisa de permissão');
  });

  it('envia a unidade escolhida e mostra a recusa da API junto ao campo', async () => {
    comEtapaAberta();
    escolher('u-b');
    tela.store.processoSeletivoId.set(PROCESSO_ID);

    const gravacao = tela.componente.persistir();
    tela.controller.expectOne(ROTA_FASES).flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    const etapas = tela.controller.expectOne(ROTA_ETAPAS);
    expect(etapas.request.body).toMatchObject([{ unidadeDasBancasId: 'u-b' }]);
    etapas.flush(recusaDeValidacao, {
      status: 422,
      statusText: 'Unprocessable Content',
      headers: PROBLEM_JSON,
    });
    await gravacao;
    tela.detectar();

    expect(texto()).toContain('A unidade escolhida não existe no cadastro.');
    expect(campo()?.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('depois de salvar, o aviso compara com a unidade que acabou de ser gravada', async () => {
    comEtapaAberta();
    escolher('u-b');
    tela.store.processoSeletivoId.set(PROCESSO_ID);

    const gravacao = tela.componente.persistir();
    tela.controller.expectOne(ROTA_FASES).flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    tela.controller.expectOne(ROTA_ETAPAS).flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    tela.controller.expectOne(ROTA_PROCESSO).flush({
      ...PROCESSO_COM_ETAPA_GRAVADA,
      etapas: [
        {
          ...PROCESSO_COM_ETAPA_GRAVADA.etapas[0],
          unidadeDasBancas: { origemId: 'u-b', sigla: 'UB', nome: 'Unidade B' },
        },
      ],
    });
    await tela.proximoPasso();
    await tela.gravouExigencias();
    await gravacao;
    tela.detectar();

    expect(texto()).not.toContain('precisa de permissão');
    escolher('u-a');
    expect(texto()).toContain('precisa de permissão na unidade nova');
  });

  const gravadoCom = (origemId: string, sigla: string, nome: string) =>
    ({
      ...PROCESSO_COM_ETAPA_GRAVADA,
      etapas: [
        { ...PROCESSO_COM_ETAPA_GRAVADA.etapas[0], unidadeDasBancas: { origemId, sigla, nome } },
      ],
    }) as unknown as ProcessoSeletivoDto;

  it('a releitura que falha depois de salvar não muda o que se sabia gravado', async () => {
    comEtapaAberta();
    escolher('u-b');
    tela.store.processoSeletivoId.set(PROCESSO_ID);

    const gravacao = tela.componente.persistir();
    tela.controller.expectOne(ROTA_FASES).flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    tela.controller.expectOne(ROTA_ETAPAS).flush(null, SEM_CONTEUDO);
    await tela.proximoPasso();
    tela.controller.expectOne(ROTA_PROCESSO).error(new ProgressEvent('error'));
    await gravacao;
    tela.detectar();

    expect(texto()).toContain('precisa de permissão na unidade nova');
    expect(tela.store.unidadesDasBancasGravadas().size).toBe(0);
  });

  it('a releitura do processo atualiza a unidade gravada, e outro processo a esvazia', () => {
    tela.store.registrarGravadoLido(gravadoCom('u-b', 'UB', 'Unidade B'));
    expect([...tela.store.unidadesDasBancasGravadas().values()]).toEqual([
      { origemId: 'u-b', sigla: 'UB', nome: 'Unidade B' },
    ]);

    tela.store.reset();

    expect(tela.store.unidadesDasBancasGravadas().size).toBe(0);
  });

  it('diz que a lista está incompleta quando o cadastro não carrega', () => {
    comEtapaAberta();

    TestBed.inject(CatalogoDeUnidadesDoCadastro).recarregar();
    tela.controller
      .expectOne((pedido) => pedido.url === ROTA_UNIDADES)
      .flush(null, { status: 500, statusText: 'Erro' });
    tela.detectar();

    expect(texto()).toContain('As unidades não carregaram');
  });

  function emConsultaComEtapaGravada(unidadeGravada: string | null) {
    comEtapaAberta();
    const etapa = tela.cronograma.etapas.at(0);
    etapa.controls.id.setValue('etapa-gravada');
    etapa.controls.unidadeDasBancasId.setValue(unidadeGravada);
    tela.store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
      etapas: [
        {
          ...PROCESSO_COM_ETAPA_GRAVADA.etapas[0],
          id: 'etapa-gravada',
          unidadeDasBancas:
            unidadeGravada === null
              ? null
              : { origemId: unidadeGravada, sigla: 'UX', nome: 'Unidade X' },
        },
      ],
    } as unknown as ProcessoSeletivoDto);
    tela.expansao.abrirFases([0]);
    tela.detectar();
    const consulta = tela.nativo.querySelector('sel-fase-em-consulta')?.textContent ?? '';
    return consulta.replace(/\s+/g, ' ');
  }

  it('diz na consulta a unidade gravada, mesmo que o cadastro já não a traga', () => {
    expect(emConsultaComEtapaGravada('u-x')).toContain(
      'Unidade que cuida das bancas UX — Unidade X',
    );
  });

  it('mostra na consulta o nome gravado, mesmo que o cadastro já use outro', () => {
    expect(emConsultaComEtapaGravada('u-a')).toContain(
      'Unidade que cuida das bancas UX — Unidade X',
    );
  });

  it('diz na consulta que vale a unidade da fase quando a etapa não declara', () => {
    expect(emConsultaComEtapaGravada(null)).toContain(
      'Unidade que cuida das bancas A unidade da fase',
    );
  });

  it('leva o foco da recusa ao próprio campo', () => {
    const etapa = comEtapaAberta();

    const [primeiro] = alvosDaRecusaDaEtapa('unidadeDasBancasId', etapaDoFormulario(etapa), 0, []);

    expect(tela.nativo.querySelector(`#${primeiro}`)).toBe(campo()?.querySelector('input'));
  });
});
