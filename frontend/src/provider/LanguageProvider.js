"use client";

import { createContext, useCallback, useContext, useMemo } from "react";

// English only. Kept as a small shim so existing components that call
// useLanguage() keep working without a Bangla version.
const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const t = useCallback((key) => key, []);

  const value = useMemo(
    () => ({
      lang: "en",
      isBangla: false,
      setLang: () => {},
      toggleLang: () => {},
      t,
    }),
    [t],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
};
