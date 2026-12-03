import React from 'react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastProps {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  onClose: (id: string) => void;
}

const variantStyles = {
  success: 'bg-success-badge text-white',
  error: 'bg-danger text-white',
  warning: 'bg-warning-badge text-white',
  info: 'bg-info text-white',
};

const variantIcons = {
  success: '✓',
  error: '✗',
  warning: '⚠',
  info: 'ℹ',
};

export const Toast: React.FC<ToastProps> = ({ 
  id, 
  title, 
  description, 
  variant,
  onClose 
}) => {
  const handleClose = () => {
    onClose(id);
  };

  return (
    <div 
      className={`relative rounded-md p-4 shadow-lg transition-all duration-300 ease-in-out transform hover:scale-105 ${variantStyles[variant]}`}
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <span className="text-xl font-bold">{variantIcons[variant]}</span>
        </div>
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium">{title}</h3>
          {description && (
            <p className="mt-1 text-sm opacity-90">{description}</p>
          )}
        </div>
        <div className="ml-4 flex flex-shrink-0">
          <button
            type="button"
            className="inline-flex rounded-md opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-offset-2"
            onClick={handleClose}
            aria-label="关闭"
          >
            <span className="text-xl font-bold">×</span>
          </button>
        </div>
      </div>
    </div>
  );
};