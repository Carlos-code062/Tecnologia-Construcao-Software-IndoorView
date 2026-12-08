import { useCallback, useEffect, useState } from "react";
import { api } from "../servicos/api.js";

// Consulta uma campanha pelo id da URL direto na API (GET /api/campanhas/:id),
// com estados de carregamento e erro. Usado nas páginas de detalhes e de edição.
export function useCampanha(id) {
  const [estado, setEstado] = useState({ campanha: null, carregando: true, erro: null });

  const consultar = useCallback(async () => {
    setEstado({ campanha: null, carregando: true, erro: null });
    try {
      setEstado({ campanha: await api.campanhas.buscar(id), carregando: false, erro: null });
    } catch (erro) {
      setEstado({ campanha: null, carregando: false, erro });
    }
  }, [id]);

  useEffect(() => { consultar(); }, [consultar]);

  return { ...estado, consultar };
}
