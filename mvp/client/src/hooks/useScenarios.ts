import { useState, useEffect } from "react";
import { httpService } from "../services/http.service";
import type { ScenarioInfo } from "../types/api";

export function useScenarios() {
  const [scenarios, setScenarios] = useState<ScenarioInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    httpService
      .getScenarios()
      .then((res) => {
        setScenarios(res.scenarios);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return { scenarios, loading, error };
}
