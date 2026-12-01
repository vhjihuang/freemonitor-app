export function activeUser() {
  return {
    isActive: true,
    deletedAt: null,
  };
}

export function activeDevice() {
  return {
    isActive: true,
  };
}

export function activeDeviceGroup() {
  return {
    isActive: true,
  };
}

export function activeAlert() {
  return {
    isActive: true,
  };
}

export function activeMetric() {
  return {
    isActive: true,
  };
}

export function validRefreshToken() {
  return {
    revoked: false,
    expiresAt: {
      gt: new Date(),
    },
  };
}

export function allUsers() {
  return {};
}

export function allDevices() {
  return {};
}

export function deletedUsers() {
  return {
    OR: [
      { isActive: false },
      { deletedAt: { not: null } },
    ],
  };
}

export function deletedDevices() {
  return {
    isActive: false,
  };
}

export function createdAtBetween(startDate: Date, endDate: Date) {
  return {
    createdAt: {
      gte: startDate,
      lte: endDate,
    },
  };
}

export function updatedAtBetween(startDate: Date, endDate: Date) {
  return {
    updatedAt: {
      gte: startDate,
      lte: endDate,
    },
  };
}

export function createdInLastDays(days: number) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return {
    createdAt: {
      gte: startDate,
    },
  };
}

export function updatedInLastDays(days: number) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return {
    updatedAt: {
      gte: startDate,
    },
  };
}

export function paginate(page: number = 1, limit: number = 10) {
  const skip = (page - 1) * limit;
  return { skip, take: limit };
}

export function sortAsc(field: string) {
  return {
    orderBy: { [field]: 'asc' },
  };
}

export function sortDesc(field: string) {
  return {
    orderBy: { [field]: 'desc' },
  };
}

export function sortByMultiple(fields: Array<{ field: string; order: 'asc' | 'desc' }>) {
  const orderBy = fields.map(({ field, order }) => ({ [field]: order }));
  return { orderBy };
}

export function includeRelations(relations: string[]) {
  const include = relations.reduce((acc, relation) => {
    acc[relation] = true;
    return acc;
  }, {} as Record<string, boolean>);

  return { include };
}

export function includeDeviceRelations() {
  return {
    include: {
      deviceGroup: true,
      metrics: {
        take: 1,
        orderBy: { timestamp: 'desc' },
      },
    },
  };
}

export function includeUserRelations() {
  return {
    include: {
      devices: true,
      deviceGroups: true,
    },
  };
}

export function combineFilters(...filters: Array<Record<string, any>>) {
  return Object.assign({}, ...filters);
}

export function searchConditions(search: string, fields: string[]) {
  if (!search) return {};
  
  return {
    OR: fields.map(field => ({
      [field]: {
        contains: search,
        mode: 'insensitive' as const,
      },
    })),
  };
}

export const DatabaseFilters = {
  activeUser,
  activeDevice,
  activeDeviceGroup,
  activeAlert,
  activeMetric,
  validRefreshToken,
  
  allUsers,
  allDevices,
  
  deletedUsers,
  deletedDevices,
  
  createdAtBetween,
  updatedAtBetween,
  createdInLastDays,
  updatedInLastDays,
  
  paginate,
  sortAsc,
  sortDesc,
  sortByMultiple,
  
  includeRelations,
  includeDeviceRelations,
  includeUserRelations,
  
  combineFilters,
  searchConditions,
};