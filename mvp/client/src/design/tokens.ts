export { useTheme } from "../contexts/ThemeContext";

export interface ThemeColors {
  primary: string;
  primaryLight: string;
  accent: string;
  success: string;
  warning: string;
  error: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  userBubble: string;
  aiBubble: string;
}

export interface Typography {
  heading1: { fontSize: number; lineHeight: number; fontWeight: "700" };
  heading2: { fontSize: number; lineHeight: number; fontWeight: "600" };
  heading3: { fontSize: number; lineHeight: number; fontWeight: "600" };
  body: { fontSize: number; lineHeight: number; fontWeight: "400" };
  bodyBold: { fontSize: number; lineHeight: number; fontWeight: "600" };
  caption: { fontSize: number; lineHeight: number; fontWeight: "400" };
  small: { fontSize: number; lineHeight: number; fontWeight: "400" };
}

export interface Spacing {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
  xxxl: number;
}

export interface Theme {
  dark: boolean;
  colors: ThemeColors;
  typography: Typography;
  spacing: Spacing;
  borderRadius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    full: number;
  };
  shadow: {
    sm: string;
    md: string;
    lg: string;
  };
}

const typography: Typography = {
  heading1: { fontSize: 28, lineHeight: 36, fontWeight: "700" },
  heading2: { fontSize: 22, lineHeight: 30, fontWeight: "600" },
  heading3: { fontSize: 18, lineHeight: 26, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" },
  bodyBold: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  caption: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  small: { fontSize: 12, lineHeight: 18, fontWeight: "400" },
};

const spacing: Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

const borderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
};

const shadow = {
  sm: "0 1px 2px rgba(0,0,0,0.05)",
  md: "0 4px 6px rgba(0,0,0,0.07)",
  lg: "0 10px 25px rgba(0,0,0,0.1)",
};

export const lightTheme: Theme = {
  dark: false,
  colors: {
    primary: "#2563EB",
    primaryLight: "#DBEAFE",
    accent: "#F59E0B",
    success: "#10B981",
    warning: "#F59E0B",
    error: "#EF4444",
    background: "#F8FAFC",
    surface: "#FFFFFF",
    surfaceAlt: "#F1F5F9",
    text: "#1E293B",
    textSecondary: "#64748B",
    textMuted: "#94A3B8",
    border: "#E2E8F0",
    userBubble: "#2563EB",
    aiBubble: "#F1F5F9",
  },
  typography,
  spacing,
  borderRadius,
  shadow,
};

export const darkTheme: Theme = {
  dark: true,
  colors: {
    primary: "#3B82F6",
    primaryLight: "#1E3A5F",
    accent: "#F59E0B",
    success: "#10B981",
    warning: "#F59E0B",
    error: "#EF4444",
    background: "#0F172A",
    surface: "#1E293B",
    surfaceAlt: "#334155",
    text: "#F1F5F9",
    textSecondary: "#94A3B8",
    textMuted: "#64748B",
    border: "#334155",
    userBubble: "#3B82F6",
    aiBubble: "#334155",
  },
  typography,
  spacing,
  borderRadius,
  shadow: {
    sm: "0 1px 2px rgba(0,0,0,0.2)",
    md: "0 4px 6px rgba(0,0,0,0.3)",
    lg: "0 10px 25px rgba(0,0,0,0.4)",
  },
};
