import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const NICKNAME_KEY = "user_nickname";
const CEFR_KEY = "user_cefr";
const ABILITY_KEY = "user_ability";

interface AbilityScoreData {
  overall: number;
  grammar: number;
  vocabulary: number;
  pronunciation: number;
  fluency: number;
  cefrLevel: string;
  confidence: number;
  assessedAt: number;
  rounds: number;
}

interface AuthContextValue {
  nickname: string | null;
  cefrLevel: string;
  abilityScore: AbilityScoreData | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  hasAbilityScore: boolean;
  login: (nickname: string) => Promise<void>;
  logout: () => Promise<void>;
  setCefrLevel: (level: string) => Promise<void>;
  setAbilityScore: (score: AbilityScoreData) => Promise<void>;
  clearAbilityScore: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  nickname: null,
  cefrLevel: "B1",
  abilityScore: null,
  isLoggedIn: false,
  isLoading: true,
  hasAbilityScore: false,
  login: async () => {},
  logout: async () => {},
  setCefrLevel: async () => {},
  setAbilityScore: async () => {},
  clearAbilityScore: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [nickname, setNickname] = useState<string | null>(null);
  const [cefrLevel, setCefrLevelState] = useState("B1");
  const [abilityScore, setAbilityScoreState] = useState<AbilityScoreData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(NICKNAME_KEY).then((saved) => {
      if (saved) setNickname(saved);
      setIsLoading(false);
    });
    AsyncStorage.getItem(CEFR_KEY).then((saved) => {
      if (saved) setCefrLevelState(saved);
    });
    AsyncStorage.getItem(ABILITY_KEY).then((saved) => {
      if (saved) {
        try {
          setAbilityScoreState(JSON.parse(saved));
        } catch { /* ignore corrupt data */ }
      }
    });
  }, []);

  const login = useCallback(async (name: string) => {
    await AsyncStorage.setItem(NICKNAME_KEY, name);
    setNickname(name);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(NICKNAME_KEY);
    await AsyncStorage.removeItem(ABILITY_KEY);
    setNickname(null);
    setAbilityScoreState(null);
  }, []);

  const setCefrLevel = useCallback(async (level: string) => {
    await AsyncStorage.setItem(CEFR_KEY, level);
    setCefrLevelState(level);
  }, []);

  const setAbilityScore = useCallback(async (score: AbilityScoreData) => {
    await AsyncStorage.setItem(ABILITY_KEY, JSON.stringify(score));
    setAbilityScoreState(score);
    // sync CEFR level
    if (score.cefrLevel) {
      setCefrLevelState(score.cefrLevel);
    }
  }, []);

  const clearAbilityScore = useCallback(async () => {
    await AsyncStorage.removeItem(ABILITY_KEY);
    setAbilityScoreState(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        nickname,
        cefrLevel,
        abilityScore,
        isLoggedIn: !!nickname,
        isLoading,
        hasAbilityScore: !!abilityScore && abilityScore.overall > 0,
        login,
        logout,
        setCefrLevel,
        setAbilityScore,
        clearAbilityScore,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
