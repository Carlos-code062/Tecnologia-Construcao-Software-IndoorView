import { useEffect, useRef, useState } from "react";

/*
 * Hook reutilizado pelos formulários de campanha e de anunciante.
 * Guarda os valores digitados, os erros por campo e o estado de envio.
 * Valida no navegador antes de enviar e, se a API recusar (422), mostra os erros dela nos campos.
 */
export function useFormulario({ inicial, validar, enviar }) {
  const [valores, setValores] = useState(inicial);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [tentativas, setTentativas] = useState(0);
  const formulario = useRef(null);

  // Depois de uma tentativa com erros, leva o foco ao primeiro campo inválido.
  useEffect(() => {
    if (tentativas) formulario.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [tentativas]);

  function alterar(evento) {
    const { name, value } = evento.target;
    setValores(atuais => ({ ...atuais, [name]: value }));
    setErros(atuais => (atuais[name] ? { ...atuais, [name]: undefined } : atuais));
  }

  async function aoEnviar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setErroGeral(null);
    const encontrados = validar(valores);
    setErros(encontrados);
    if (Object.keys(encontrados).length) {
      setTentativas(n => n + 1);
      return;
    }
    setEnviando(true);
    try {
      await enviar(valores);
    } catch (erro) {
      if (erro.status === 422 && erro.detalhes?.length) setErros(erro.errosPorCampo);
      setErroGeral(erro);
      setTentativas(n => n + 1);
    } finally {
      setEnviando(false);
    }
  }

  return { valores, setValores, erros, erroGeral, enviando, alterar, aoEnviar, formulario };
}
