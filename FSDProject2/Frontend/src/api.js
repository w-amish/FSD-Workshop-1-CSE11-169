import axios from "axios";

const api = axios.create({ baseURL: "/api", timeout: 12000, withCredentials: true });
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("hrms_user");
      window.dispatchEvent(new Event("hrms:logout"));
    }
    return Promise.reject(error);
  }
);
export default api;
