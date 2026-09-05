import { api } from './client';
import type { Attachment } from '../types/api';

export const uploadsApi = {
  list: () => api.get<Attachment[]>('/uploads/attachments'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('attachment', file);
    return api.post<Attachment>('/uploads/attachments', form);
  },
};
