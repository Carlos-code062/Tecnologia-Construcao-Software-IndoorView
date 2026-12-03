// Leitura do corpo JSON enviado pelo cliente, comum a todos os recursos.

export function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

// Aceita um inteiro positivo (número ou texto só com dígitos). Retorna null se inválido.
export function lerId(valor) {
  if (typeof valor === "number") return Number.isSafeInteger(valor) && valor > 0 ? valor : null;
  if (typeof valor === "string" && /^[1-9]\d{0,15}$/.test(valor.trim())) {
    const numero = Number(valor.trim());
    return Number.isSafeInteger(numero) ? numero : null;
  }
  return null;
}

export function normalizarTexto(texto) {
  return String(texto).trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * Lê o corpo de acordo com as regras do recurso.
 * regras: { textos, inteiros, somenteLeitura, substituidos }
 *   textos: campos de texto (espaços nas extremidades são removidos);
 *   inteiros: ids de outros recursos (chaves estrangeiras);
 *   somenteLeitura: campos calculados pelo servidor, ignorados se enviados;
 *   substituidos: campos antigos, com a orientação do campo que os substituiu.
 * idDaRota: na alteração, o "id" do corpo só é aceito se for igual ao da URL.
 * Retorna { valores, detalhes }.
 */
export function lerEntrada(corpo, regras, idDaRota = null) {
  if (!ehObjeto(corpo)) {
    return { valores: {}, detalhes: [{ campo: "corpo", mensagem: "O corpo da requisição deve ser um objeto JSON." }] };
  }
  const { textos = [], inteiros = [], somenteLeitura = [], substituidos = {} } = regras;
  const valores = {};
  const detalhes = [];
  for (const [campo, valor] of Object.entries(corpo)) {
    if (campo === "id") {
      if (idDaRota === null) detalhes.push({ campo, mensagem: "O id é gerado pelo banco de dados e não deve ser enviado." });
      else if (lerId(valor) !== idDaRota) detalhes.push({ campo, mensagem: "O id do corpo é diferente do id da URL." });
    } else if (somenteLeitura.includes(campo)) {
      continue;
    } else if (Object.hasOwn(substituidos, campo)) {
      detalhes.push({ campo, mensagem: substituidos[campo] });
    } else if (textos.includes(campo)) {
      if (typeof valor === "string") valores[campo] = valor.trim();
      else detalhes.push({ campo, mensagem: "O valor deve ser um texto." });
    } else if (inteiros.includes(campo)) {
      const id = lerId(valor);
      if (id !== null) valores[campo] = id;
      else detalhes.push({ campo, mensagem: "Informe o id numérico (inteiro positivo)." });
    } else {
      detalhes.push({ campo, mensagem: "Campo não permitido." });
    }
  }
  return { valores, detalhes };
}

// Valida um campo de texto obrigatório com tamanho mínimo e máximo.
export function validarTextoObrigatorio(objeto, campo, rotulo, detalhes, minimo = 3, maximo = 80) {
  const valor = objeto[campo];
  if (valor === undefined || valor === "") detalhes.push({ campo, mensagem: rotulo + " é obrigatório." });
  else if (valor.length < minimo || valor.length > maximo) {
    detalhes.push({ campo, mensagem: rotulo + " deve ter entre " + minimo + " e " + maximo + " caracteres." });
  }
}
