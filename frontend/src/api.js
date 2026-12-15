import axios from "axios";

export const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
  withCredentials: true
});

export function apiErrorMessage(error) {
  return error.response?.data?.message || "Something went wrong. Please try again.";
}
