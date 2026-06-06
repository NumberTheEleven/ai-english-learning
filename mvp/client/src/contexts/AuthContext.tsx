import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const NICKNAME_KEY = "user_nickname";
const CEFR_KEY = "user_cefr";

interface AuthContextValue {
  nickname: string | null;
  cefrLevel: string;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (nickname: string) => Promise<void>;
  logout: () => Promise<void>;
  setCefrLevel: (level: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  nickname: null,
  cefrLevel: "B1",
  isLoggedIn: false,
  isLoading: true,
  login: async () => {},
  logout: async () => {},
  setCefrLevel: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [nickname, setNickname] = useState<string | null>(null);
  const [cefrLevel, setCefrLevelState] = useState("B1");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(NICKNAME_KEY).then((saved) => {
      if (saved) setNickname(saved);
      setIsLoading(false);
    });
    AsyncStorage.getItem(CEFR_KEY).then((saved) => {
      if (saved) setCefrLevelState(saved);
    });
  }, []);

  const login = useCallback(async (name: string) => {
    await AsyncStorage.setItem(NICKNAME_KEY, name);
    setNickname(name);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(NICKNAME_KEY);
    setNickname(null);
  }, []);

  const setCefrLevel = useCallback(async (level: string) => {
    await AsyncStorage.setItem(CEFR_KEY, level);
    setCefrLevelState(level);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        nickname,
        cefrLevel,
        isLoggedIn: !!nickname,
        isLoading,
        login,
        logout,
        setCefrLevel,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
