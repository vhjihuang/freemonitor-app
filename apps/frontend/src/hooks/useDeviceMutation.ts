'use client';

import { useToastContext } from '@/components/providers/toast-provider';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { rpc, unwrap } from '@/lib/rpc';
import { Device, UpdateDeviceDto } from '@freemonitor/types';

export const useCreateDevice = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  return useMutation({
    mutationFn: (deviceData: UpdateDeviceDto & { name: string; ipAddress: string }) =>
      unwrap<Device>(rpc.api.v1.devices.$post({ json: deviceData })),
    onSuccess: (newDevice) => {
      queryClient.setQueryData(['devices'], (oldDevices: Device[] | undefined) => {
        return oldDevices ? [...oldDevices, newDevice] : [newDevice];
      });
      
      addToast({
        title: '设备创建成功',
        description: `设备 ${newDevice.name} 已成功创建`,
        variant: 'success'
      });
    },
    onError: (error: Error) => {
      addToast({
        title: '设备创建失败',
        description: error.message || '创建设备时发生未知错误',
        variant: 'error'
      });
    }
  });
};

export const useUpdateDevice = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDeviceDto }) => {
      const patchInput = { param: { id }, json: data };
      return unwrap<Device>(rpc.api.v1.devices[':id'].$patch(patchInput));
    },
    onSuccess: (updatedDevice) => {
      queryClient.setQueryData(['devices'], (oldDevices: Device[] | undefined) => {
        if (!oldDevices) return [updatedDevice];
        return oldDevices.map(device => 
          device.id === updatedDevice.id ? updatedDevice : device
        );
      });
      
      addToast({
        title: '设备更新成功',
        description: `设备 ${updatedDevice.name} 已成功更新`,
        variant: 'success'
      });
    },
    onError: (error: Error) => {
      addToast({
        title: '设备更新失败',
        description: error.message || '更新设备时发生未知错误',
        variant: 'error'
      });
    }
  });
};

export const useDeleteDevice = () => {
  const queryClient = useQueryClient();
  const { addToast } = useToastContext();

  return useMutation({
    mutationFn: (id: string) =>
      unwrap<void>(rpc.api.v1.devices[':id'].$delete({ param: { id } })),
    onSuccess: (_, deletedDeviceId) => {
      queryClient.setQueryData(['devices'], (oldDevices: Device[] | undefined) => {
        return oldDevices ? oldDevices.filter(device => device.id !== deletedDeviceId) : [];
      });
      
      addToast({
        title: '设备删除成功',
        description: '设备已成功删除',
        variant: 'success'
      });
    },
    onError: (error: Error) => {
      addToast({
        title: '设备删除失败',
        description: error.message || '删除设备时发生未知错误',
        variant: 'error'
      });
    }
  });
};