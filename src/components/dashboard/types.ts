export type NotifyKind = 'success' | 'error' | 'info';

export type NotifyFn = (kind: NotifyKind, message: string) => void;

export type DashboardTab = 'agent' | 'whatsapp' | 'test' | 'history';
