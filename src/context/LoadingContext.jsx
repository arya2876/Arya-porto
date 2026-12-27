import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePortfolioContext } from './PortfolioDataContext';

const LoadingContext = createContext({
  isLoading: true,
  isLoaded: false,
  finishLoading: () => {},
});

export const LoadingProvider = ({ children }) => {
  const { loaded } = usePortfolioContext();
  const [passed, setPassed] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  // Pengunjung yang melewati layar pembuka sebelum datanya tiba menunggu di baliknya.
  const isLoading = !passed || !loaded;
  const finishLoading = useCallback(() => setPassed(true), []);

  // Loader mulai menyapu ke atas (animasi exit VideoLoader); isi halaman mulai
  // bergerak sedikit sesudahnya supaya terlihat menyambung.
  useEffect(() => {
    if (isLoading) return undefined;
    const timer = setTimeout(() => setIsLoaded(true), 250);
    return () => clearTimeout(timer);
  }, [isLoading]);

  return (
    <LoadingContext.Provider
      value={{
        isLoading,
        isLoaded,
        finishLoading,
      }}
    >
      {children}
    </LoadingContext.Provider>
  );
};

export const useLoading = () => useContext(LoadingContext);

export default LoadingContext;
