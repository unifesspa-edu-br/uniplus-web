import { corpoDoProblema, type RespostaSimulada } from './notas-do-enem';

export function problemaComPagina(
  status: number,
  codigo: string,
  title: string,
  detail?: string,
): RespostaSimulada {
  const corpo = corpoDoProblema(status, codigo, title, detail);
  const type = `https://erros.uniplus.unifesspa.edu.br/${corpo.code}`;
  const body = JSON.stringify({ ...corpo, type });
  return { status, contentType: 'application/problem+json', body };
}
