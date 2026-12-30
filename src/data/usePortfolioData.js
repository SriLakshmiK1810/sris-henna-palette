import { useEffect, useState } from 'react';
import bundledPortfolio from './portfolio.json';

export default function usePortfolioData() {
  const [portfolio, setPortfolio] = useState(bundledPortfolio);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/portfolio', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Portfolio could not be refreshed.');
        return response.json();
      })
      .then(data => {
        if (Array.isArray(data.items) && Array.isArray(data.categories) && data.routeAliases) setPortfolio(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return portfolio;
}
