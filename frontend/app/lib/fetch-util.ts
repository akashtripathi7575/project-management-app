import axios from "axios";
import type { AxiosError } from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api-v1";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    config.headers["Authorization"] = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("Force-logout"));
    }
    return Promise.reject(error);
  },
);

const postData = async <T>(path: string, data: unknown): Promise<T> => {
  const response = await api.post(path, data);
  return response.data;
}

const fetchData = async <T>(path: string): Promise<T> => {
  const response = await api.get(path);
  return response.data;
}

const updateData = async <T>(path: string, data: unknown): Promise<T> => {
  const response = await api.put(path, data);
  return response.data;
}

const deleteData = async <T>(path: string): Promise<T> => {
  const response = await api.delete(path);
  return response.data;
}

const patchData = async <T>(path: string, data: unknown): Promise<T> => {
  const response = await api.patch(path, data);
  return response.data;
}

const getApiErrorMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) => {
  const apiError = error as AxiosError<{ message?: string }>;
  if (apiError.code === "ECONNABORTED" || apiError.code === "ERR_NETWORK") return "The server may be waking up or temporarily unreachable. Please wait a moment and try again.";
  return apiError.response?.data?.message || fallback;
};

export { postData, fetchData, updateData, patchData, deleteData, getApiErrorMessage };
