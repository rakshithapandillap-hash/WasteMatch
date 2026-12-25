import httpClient from './httpClient';

export function apiMessage(error) {
  return (
    error.response?.data?.errors?.[0]?.message ||
    error.response?.data?.message ||
    'Unable to reach WasteMatch. Please try again.'
  );
}

export async function readUser(path = '/auth/me') {
  const response = await httpClient.get(path);
  return response.data.data;
}
