import { z } from 'zod';

const incidentFields = {
  title: z.string().trim().min(4).max(120),
  description: z.string().trim().min(12).max(2000),
  service: z.string().trim().min(2).max(60),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  status: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
  assignee: z.string().trim().min(2).max(60),
};
export const createIncidentSchema = z.object(incidentFields).strict();
export const updateIncidentSchema = z.object(incidentFields).partial().strict().refine(v => Object.keys(v).length > 0, 'At least one field is required');
