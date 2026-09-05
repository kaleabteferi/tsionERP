import { api } from './client';
import type { CompanyInfo } from '../types/api';

export const metaApi = {
  company: () => api.get<CompanyInfo>('/meta/company'),
};
