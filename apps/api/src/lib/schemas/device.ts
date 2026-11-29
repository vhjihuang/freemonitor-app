import { z } from "zod";

export const deviceListQuerySchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  page: z.coerce.number().optional().catch(undefined),
  limit: z.coerce.number().optional().catch(undefined),
  deviceGroupId: z.string().optional(),
  type: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.string().optional(),
});

export const deviceCursorQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  status: z.string().optional(),
  type: z.string().optional(),
  deviceGroupId: z.string().optional(),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

export type DeviceListQuery = z.infer<typeof deviceListQuerySchema>;

export type DeviceCursorQuery = z.infer<typeof deviceCursorQuerySchema>;
