import axios, { AxiosHeaders } from 'axios';

export const AUTH_TOKEN_KEY = 'fairshare_auth_token';

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null) {
  unauthorizedListener = listener;
}

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
const normalizedApiUrl = rawApiUrl ? rawApiUrl.replace(/\/+$/, '') : '';
const baseURL = normalizedApiUrl
  ? normalizedApiUrl.endsWith('/api')
    ? normalizedApiUrl
    : `${normalizedApiUrl}/api`
  : 'http://localhost:8080/api';

const api = axios.create({
  baseURL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers = AxiosHeaders.from(config.headers);
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url || '';
    const isAuthEntry = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthEntry) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      unauthorizedListener?.();
    }
    return Promise.reject(error);
  }
);

// Auth
export const registerUser = (data: { name: string; email: string; password: string }) =>
  api.post('/auth/register', data).then((res) => res.data);
export const loginUser = (data: { email: string; password: string }) =>
  api.post('/auth/login', data).then((res) => res.data);
export const logoutUser = () => api.post('/auth/logout').then((res) => res.data);
export const getMe = () => api.get('/auth/me').then((res) => res.data);

// Users & Friends
export const getUsers = () => api.get('/users').then((res) => res.data);
export const getFriends = () => api.get('/users/friends').then((res) => res.data);
export const getRegisteredUsers = (query = '') =>
  api.get('/users/registered', { params: query ? { query } : {} }).then((res) => res.data);
export const createUser = (data: { name: string; email: string }) =>
  api.post('/users', data).then((res) => res.data);
export const linkRegisteredFriend = (friendId: number) =>
  api.post('/users/friends/link', { friendId }).then((res) => res.data);
export const removeFriend = (friendId: number) =>
  api.delete(`/users/friends/${friendId}`).then((res) => res.data);

// Categories
export const getCategories = () => api.get('/categories').then((res) => res.data);
export const createCategory = (data: any) => api.post('/categories', data).then((res) => res.data);

// Bank Accounts
export const getBankAccounts = (userId: number) =>
  api.get(`/bank-accounts/${userId}`).then((res) => res.data);
export const createBankAccount = (data: any) =>
  api.post('/bank-accounts', data).then((res) => res.data);
export const updateBankAccount = (id: number, data: any) =>
  api.put(`/bank-accounts/${id}`, data).then((res) => res.data);
export const deleteBankAccount = (id: number) =>
  api.delete(`/bank-accounts/${id}`).then((res) => res.data);
export const setDefaultBankAccount = (id: number) =>
  api.put(`/bank-accounts/${id}/default`).then((res) => res.data);
export const getAccountSpending = (userId: number) =>
  api.get(`/bank-accounts/${userId}/spending`).then((res) => res.data);

// Expenses
export const createExpense = (data: any) => api.post('/expenses', data).then((res) => res.data);
export const getExpenses = () => api.get('/expenses').then((res) => res.data);
export const getExpenseById = (id: number) => api.get(`/expenses/${id}`).then((res) => res.data);
export const getExpensesHistory = (params: {
  year: number;
  month: number;
  page?: number;
  size?: number;
}) => api.get('/expenses/history', { params }).then((res) => res.data);
export const updateExpense = (id: number, data: any) =>
  api.put(`/expenses/${id}`, data).then((res) => res.data);
export const deleteExpense = (id: number) =>
  api.delete(`/expenses/${id}`).then((res) => res.data);

// Dashboard
export const getDashboard = (userId: number) =>
  api.get(`/dashboard/${userId}`).then((res) => res.data);

// Settlements
export const getSettlementSummary = (userId: number) =>
  api.get(`/settlements/${userId}/summary`).then((res) => res.data);
export const getSettlements = (userId: number) =>
  api.get(`/settlements/${userId}`).then((res) => res.data);
export const getPairwiseBreakdown = (userId: number, friendId: number) =>
  api.get(`/settlements/${userId}/breakdown/${friendId}`).then((res) => res.data);
export const createSettlement = (data: any) =>
  api.post('/settlements', data).then((res) => res.data);
export const deleteSettlement = (id: number) =>
  api.delete(`/settlements/${id}`).then((res) => res.data);

// Things to Buy (Shopping List)
export const getShoppingItems = (priority?: string) =>
  api
    .get('/shopping-list', { params: priority ? { priority } : {} })
    .then((res) => res.data);
export const createShoppingItem = (data: any) =>
  api.post('/shopping-list', data).then((res) => res.data);
export const updateShoppingItem = (id: number, data: any) =>
  api.put(`/shopping-list/${id}`, data).then((res) => res.data);
export const toggleShoppingItem = (id: number) =>
  api.put(`/shopping-list/${id}/toggle`).then((res) => res.data);
export const deleteShoppingItem = (id: number) =>
  api.delete(`/shopping-list/${id}`).then((res) => res.data);
export const clearPurchasedShoppingItems = () =>
  api.delete('/shopping-list/purchased').then((res) => res.data);
