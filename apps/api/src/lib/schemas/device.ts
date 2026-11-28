import { z } from "zod";

export const deviceListQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(["ONLINE", "OFFLINE", "DEGRADED", "UNKNOWN", "MAINTENANCE", "all"]).optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  deviceGroupId: z.string().optional(),
  type: z.enum(["SERVER", "ROUTER", "IOT", "all"]).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

export type DeviceListQuery = z.infer<typeof deviceListQuerySchema>;
