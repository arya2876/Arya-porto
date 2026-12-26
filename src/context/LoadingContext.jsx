import { createContext, useContext, useState, useCallback } from 'react';

const LoadingContext = createContext({
  isLoading: true,
  isLoaded: false,
  finishLoading: () => {},
});

export const LoadingProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  const finishLoading = useCallback(() => {
    // Loader mulai menyapu ke atas (animasi exit VideoLoader); isi halaman mulai
    // bergerak sedikit sesudahnya supaya terlihat menyambung.
    setIsLoading(false);
    setTimeout(() => setIsLoaded(true), 250);
  }, []);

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
