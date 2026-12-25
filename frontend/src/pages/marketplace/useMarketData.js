import { useEffect, useState } from 'react';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';

export default function useMarketData(path, params = '', refreshKey = '') {
  const [sequence, setSequence] = useState(0);
  const [result, setResult] = useState(null);
  const query = typeof params === 'string' ? params : params.toString();
  const key = JSON.stringify([path, query, sequence, refreshKey]);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    httpClient
      .get(path, {
        params: new URLSearchParams(query),
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ key, error: apiMessage(error) });
      });
    return () => controller.abort();
  }, [path, query, key]);
  const current = path && result?.key === key ? result : null;
  return {
    payload: current?.data,
    error: current?.error,
    loading: Boolean(path && !current),
    reload: () => setSequence((value) => value + 1),
  };
}
