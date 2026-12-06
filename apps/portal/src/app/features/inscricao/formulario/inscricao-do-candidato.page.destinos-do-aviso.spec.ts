import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { edicoesNaoSalvas, reaplicarEdicoes } from './edicoes-nao-salvas';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';
import {
  CenarioDaInscricao,
  DIREITO,
  MEDICINA,
  inscricao,
} from './inscricao-do-candidato.page.testing';

const avisos: [string, AvisoDeEdicao, string][] = [
  [
    'termo',
    {
      formularioCodigo: 'INSCRICAO',
      codigo: 'VERACIDADE',
      rotulo: 'Termo',
      motivo: 'mudou',
      tipo: 'termo',
    },
    '[data-campo="Inscricao:VERACIDADE"] input',
  ],
  [
    'curso',
    {
      formularioCodigo: null,
      codigo: 'ofertaCursoId',
      rotulo: 'Curso',
      motivo: 'mudou',
      tipo: 'curso',
    },
    '#inscricao-oferta input',
  ],
  [
    'ocorrência',
    {
      formularioCodigo: 'INSCRICAO',
      codigo: 'FAMILIA',
      rotulo: 'Ocorrência',
      motivo: 'divergente',
      tipo: 'grupo',
      ocorrenciaId: 'dois',
      campoDoGrupo: 'RENDA',
      valorGravado: 3,
    },
    '[data-campo="FAMILIA.dois.RENDA"] input',
  ],
  [
    'ocorrência removida',
    {
      formularioCodigo: 'INSCRICAO',
      codigo: 'FAMILIA',
      rotulo: 'Removida',
      motivo: 'divergente',
      tipo: 'grupo',
      ocorrenciaId: 'removida',
      ocorrenciaRemovida: true,
      valorGravado: { id: 'removida', respostas: { RENDA: 3 } },
    },
    '[data-campo="FAMILIA"] legend',
  ],
];

describe('destinos do aviso de edição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());

  it('apresenta nomes distintos para campos e ocorrências divergentes', async () => {
    cenario.servico.formularios = [formularioComGrupo(false, true)];
    const ocorrencias = (valor: number) => [
      { id: 'um', respostas: { RENDA: valor } },
      { id: 'dois', respostas: { RENDA: valor } },
    ];
    cenario.servico.inscricao = inscricao({ grupos: { FAMILIA: ocorrencias(1) } });
    const tela = await cenario.abrir();
    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    const carga = leitura.carregada();
    if (!carga) throw new Error('Inscrição não carregada');
    const edicoes = edicoesNaoSalvas(carga, {
      simulacao: { grupos: { FAMILIA: ocorrencias(2) } },
      termosAceitos: new Map(),
      ofertas: { ofertaCursoId: null, ofertaCursoSegundaOpcaoId: null },
    });
    const gravada = { grupos: { FAMILIA: ocorrencias(3) } };
    const formularios = carga.formularios.map((f) => ({
      ...f,
      gravado: gravada,
      inicial: gravada,
    }));
    leitura.resultadoDasEdicoes.set(reaplicarEdicoes(edicoes, { ...carga, formularios }));
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .conflito.set('Inscrição atualizada');
    cenario.fixture.detectChanges();
    const nomes = [...tela.querySelectorAll('ui-alert button')].map((botao) =>
      botao.textContent?.trim(),
    );
    expect(nomes).toContain('Integrante — 1º registro — Renda');
    expect(nomes).toContain('Integrante — 2º registro — Renda');
  });

  it.each(avisos)('leva o foco ao destino de %s', async (_nome, aviso, destino) => {
    cenario.servico.formularios = [formularioComGrupo()];
    cenario.servico.ofertas = [MEDICINA, DIREITO];
    cenario.servico.inscricao = inscricao({
      grupos: {
        FAMILIA: [
          { id: 'um', respostas: { RENDA: 1 } },
          { id: 'dois', respostas: { RENDA: 2 } },
        ],
      },
    });
    const tela = await cenario.abrir();
    await cenario.irAoPasso(tela, 'Dados pessoais');
    const leitura = cenario.fixture.debugElement.injector.get(LeituraDaInscricao);
    const carga = leitura.carregada();
    if (!carga) throw new Error('Inscrição não carregada');
    leitura.resultadoDasEdicoes.set({
      formularios: carga.formularios,
      ofertas: { ofertaCursoId: null, ofertaCursoSegundaOpcaoId: null },
      naoReaplicadas: aviso.motivo === 'mudou' ? [aviso] : [],
      divergentes: aviso.motivo === 'divergente' ? [aviso] : [],
    });
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .conflito.set('Inscrição atualizada');
    cenario.fixture.detectChanges();
    const atalho = [...tela.querySelectorAll('button')].find(
      (botao) => botao.textContent?.trim() === aviso.rotulo,
    );
    expect(atalho).toBeDefined();
    expect(atalho?.classList).toContain('btn--quebrar-linha');
    atalho?.focus();
    expect(document.activeElement).toBe(atalho);
    // O DOM de teste não executa a ação padrão do Enter em botões.
    atalho?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await cenario.clicar(atalho as HTMLButtonElement);
    expect(tela.querySelector(destino)).not.toBeNull();
    expect(document.activeElement).toBe(tela.querySelector(destino));
    if (aviso.ocorrenciaRemovida) {
      expect(document.activeElement?.closest('.formulario-candidato__ocorrencia')).toBeNull();
      expect(tela.textContent).toContain('Você removeu este registro');
    }
  });
});
