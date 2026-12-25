import axios from 'axios';

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

/**
 * Shared Axios instance for WasteMatch REST API requests.
 * Include the browser-managed session cookie on requests to the API.
 */
const httpClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Verifies API reachability via GET /api/health.
 */
export async function checkApiHealth() {
  const response = await httpClient.get('/health');
  return response.data;
}

export default httpClient;
