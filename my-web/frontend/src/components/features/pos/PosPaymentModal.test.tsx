import { act, render, screen } from '@testing-library/react';
import { orderService, type PaymentState } from '@/services/order.service';
import { PosPaymentModal } from './PosPaymentModal';

jest.mock('@/services/order.service', () => ({
  orderService: {
    createPaymentLink: jest.fn(),
    resumePayment: jest.fn(),
    getPaymentLinkStatus: jest.fn(),
  },
}));
jest.mock('@/store/useToastStore', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const api = jest.mocked(orderService);
const key = 'foodai:payos:5:2';
const props = {
  isOpen: true,
  onClose: jest.fn(),
  onPaymentSuccess: jest.fn(),
  storageKey: key,
  checkout: {
    restaurantId: 1,
    tableId: 2,
    subtotal: 35000,
    total: 35000,
    discount: 0,
    items: [{ foodId: 1, price: 35000, quantity: 1 }],
  },
  tableName: 'A',
};
const pending: PaymentState = {
  status: 'PENDING',
  amount: 35000,
  orderCode: 10001,
  orderId: null,
  expiresAt: Date.now() + 300000,
  description: 'POS 10001',
  qrCode: 'sample',
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  localStorage.clear();
});
afterEach(() => {
  jest.useRealTimers();
});

it('keeps polling through countdown ticks and waits for the saved order', async () => {
  api.createPaymentLink.mockResolvedValue(pending);
  api.getPaymentLinkStatus
    .mockResolvedValueOnce({ ...pending, status: 'RECEIVED' })
    .mockResolvedValueOnce({ ...pending, status: 'PAID', orderId: 42 });
  await act(async () => {
    render(<PosPaymentModal {...props} />);
  });
  expect(api.createPaymentLink).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 3; i++)
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000);
    });
  expect(api.getPaymentLinkStatus).toHaveBeenCalledTimes(1);
  expect(props.onPaymentSuccess).not.toHaveBeenCalled();
  expect(screen.getByText(/không thu tiền lần nữa/i)).toBeInTheDocument();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(6000);
  });
  expect(props.onPaymentSuccess).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(key)).toBeNull();
});

it('creates a fresh link from the current cart when the stored one was cancelled', async () => {
  localStorage.setItem(key, 'failed-before');
  api.resumePayment.mockResolvedValue({ status: 'CANCELLED' });
  api.createPaymentLink.mockResolvedValue(pending);
  await act(async () => {
    render(<PosPaymentModal {...props} />);
  });
  expect(api.resumePayment).toHaveBeenCalledWith('failed-before');
  expect(api.createPaymentLink).toHaveBeenCalledTimes(1);
  expect(api.createPaymentLink.mock.calls[0][0]).toEqual(props.checkout);
  const newId = api.createPaymentLink.mock.calls[0][1];
  expect(newId).not.toBe('failed-before');
  expect(localStorage.getItem(key)).toBe(newId);
  expect(props.onClose).not.toHaveBeenCalled();
});

it('resumes an existing payment after reload without creating another link', async () => {
  localStorage.setItem(key, 'existing');
  api.resumePayment.mockResolvedValue({ ...pending, status: 'PAID', orderId: 42 });
  await act(async () => {
    render(<PosPaymentModal {...props} checkout={null} />);
  });
  expect(api.resumePayment).toHaveBeenCalledWith('existing');
  expect(api.createPaymentLink).not.toHaveBeenCalled();
  expect(props.onPaymentSuccess).toHaveBeenCalledTimes(1);
});
