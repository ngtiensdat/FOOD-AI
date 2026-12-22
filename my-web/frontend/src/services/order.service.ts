import { apiClient } from '@/lib/api-client';

export interface CreateOrderPayload {
  restaurantId: number;
  tableId?: number;
  posTerminalId?: number;
  paymentMethod?: 'CASH' | 'TRANSFER';
  voucherCode?: string;
  subtotal: number;
  discount: number;
  total: number;
  items: {
    foodId: number;
    quantity: number;
    price: number;
  }[];
}

export interface PaymentState {
  orderCode: number;
  orderId: number | null;
  amount: number;
  checkoutUrl?: string;
  qrCode?: string;
  description?: string;
  expiresAt: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'RECEIVED' | 'REVIEW';
}

export const orderService = {
  createOrder: async (payload: CreateOrderPayload) => {
    return apiClient.post('/orders', payload);
  },
  getOrders: async (restaurantId: number) => {
    return apiClient.get(`/orders/restaurant/${restaurantId}`);
  },
  createPaymentLink: (order: CreateOrderPayload, requestId: string) =>
    apiClient.post<PaymentState>('/orders/payment-link', { ...order, requestId }),
  resumePayment: (requestId: string) =>
    apiClient.get<PaymentState | {status:'CANCELLED'}>(`/orders/payment-request/${requestId}`),
  getPaymentLinkStatus: (orderCode: number) =>
    apiClient.get<PaymentState>(`/orders/payment-link/${orderCode}`),
  cancelPaymentLink: (orderCode: number) =>
    apiClient.post<PaymentState>(`/orders/payment-link/${orderCode}/cancel`, {}),
};
