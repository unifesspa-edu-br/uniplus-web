export { esperarFecharIndisponivel } from './lib/botao-fechar-do-dialogo.testing';
export { esperarBotaoDoRodapeEmOperacao } from './lib/botao-do-rodape-em-operacao.testing';
export { esperarOperacaoEmCurso } from './lib/operacao-em-curso-do-dialogo.testing';
export {
  esperarUmTurno,
  ligarRelogioControlado,
  passarOTempo,
} from './lib/relogio-controlado.testing';
export {
  errorResult,
  mockCausaGeral,
  mockProblemDetails,
  mockValidationError,
  okResult,
} from '@uniplus/shared-core/http/testing';

export {
  provedoresDeHttpComConferencia,
  encerrarConferenciaDoContrato,
} from './lib/interceptador-de-conferencia.testing';
export * from './lib/folha-de-estilo.testing';
export * from './lib/glifos-dos-icones.testing';
export { testarInicializacaoDoAplicativo } from './lib/inicializacao-do-aplicativo.testing';
export {
  TIPOS_DE_CAMPO_SIMULADOS,
  rotuloSimuladoDoTipoDeCampo,
} from './lib/tipos-de-campo-simulados.testing';
export * from './lib/avisos-da-pagina.testing';
export { aparelhoNoFuso } from './lib/aparelho-no-fuso.testing';
export { armazenamentoSimulado } from './lib/armazenamento-simulado.testing';
export { verificarTitulosDasRotas } from './lib/titulos-das-rotas.testing';
export {
  aguardarVerificacao,
  avancarAteAConsultaDaVerificacao,
  emVerificacao,
} from './lib/verificacao-de-arquivo.testing';
