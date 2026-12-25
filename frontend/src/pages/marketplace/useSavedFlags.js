import { useState } from 'react';
import { useAuth } from '../../api/useAuth';
import useMarketData from './useMarketData';

export default function useSavedFlags(materials) {
  const { user } = useAuth();
  const ids = materials.map(({ _id }) => _id).join(',');
  const { payload, loading, error } = useMarketData(
    user?.role === 'business' && ids ? '/saved-materials/status' : null,
    new URLSearchParams({ ids }),
  );
  const [changes, setChanges] = useState({});
  const scope = user?._id;
  return {
    ready: !loading && !error,
    error,
    isSaved: (id) =>
      changes[scope]?.[id] ?? Boolean(payload?.data?.includes(id)),
    toggle: (id, value) =>
      setChanges((existing) => ({
        ...existing,
        [scope]: { ...existing[scope], [id]: value },
      })),
  };
}
