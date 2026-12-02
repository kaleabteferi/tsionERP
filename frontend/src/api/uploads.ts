import { api } from './client';
import type { Attachment } from '../types/api';

// File attachments needed the old server's disk/S3 storage and aren't
// used by any page; listing returns an empty set.
export const uploadsApi = {
  list: () => api.get<Attachment[]>('/uploads/attachments'),
};
