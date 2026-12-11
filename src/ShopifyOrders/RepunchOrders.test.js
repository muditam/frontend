import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import cartReducer, {
  addToCart,
  setAddressConfirmed,
  setAddresses,
  setConfirmedAddress,
  setCustomerId,
  setCustomerName,
  setPhoneNumber,
} from '../features/cart/cartSlice';
import { createRepunchStore } from './RepunchCheckout';
import CartDrawer from './CartDrawer';
import RepunchOrdersPage from './RepunchOrdersPage';

jest.mock('axios', () => {
  const client = { get: jest.fn(), post: jest.fn(), isCancel: jest.fn(() => false) };
  return { ...client, create: () => client };
});
jest.mock('react-confetti', () => () => null);
jest.mock('./OrderDetailsPopup', () => () => null);

const source = { _id: 'shiptrack:19017263939894', orderName: '#MA100', customerName: 'RTO Customer', contactNumber: '9999999999', agentName: 'Sales Expert', products: [], status: 'RTO Delivered', customerAddress: { address1: 'Test Road', city: 'Delhi', province: 'Delhi', zip: '110001' } };
const history = { _id: 'MA100', status: 'completed', originalOrder: { orderName: '#MA100', customerName: 'RTO Customer', amount: 1475, products: [] }, replacementOrder: { id: 2, name: '#MA101', amount: 1, paymentMode: 'COD' }, createdBy: { name: 'Ops Agent' } };
const trustedIdentity = { customerId: '700', customerName: source.customerName, contactNumber: source.contactNumber };

beforeEach(() => {
  jest.clearAllMocks();
  window.matchMedia = jest.fn().mockImplementation((query) => ({ matches: false, media: query, onchange: null, addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn() }));
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? trustedIdentity : [] }));
  sessionStorage.setItem('user', JSON.stringify({ fullName: 'Ops Agent', role: 'Retention Agent' }));
});
afterEach(cleanup);

test('repunch cart is isolated and prefills the original address for review', () => {
  const normal = configureStore({ reducer: { cart: cartReducer } });
  normal.dispatch(setPhoneNumber('8888888888'));
  const repunch = createRepunchStore(source);
  expect(repunch.getState().cart.phoneNumber).toBe('9999999999');
  expect(repunch.getState().cart.newAddress.address1).toBe('Test Road');
  expect(repunch.getState().cart.addressConfirmed).toBe(false);
  repunch.dispatch(setPhoneNumber('7777777777'));
  expect(normal.getState().cart.phoneNumber).toBe('8888888888');
  expect(createRepunchStore({ ...source, contactNumber: '6666666666' }).getState().cart.cart).toEqual([]);
});

function checkoutStore() {
  const initial = cartReducer(undefined, { type: '@@INIT' });
  return configureStore({ reducer: { cart: cartReducer }, preloadedState: { cart: {
    ...initial,
    cart: [{ product: { id: 1, title: 'Test Product' }, variant: { id: 123, title: '1 Bottle', price: '1475' }, quantity: 1 }],
    appliedDiscount: 1474, paymentMethod: 'COD', phoneNumber: '9999999999', customerName: 'RTO Customer', addressConfirmed: true,
    confirmedAddress: { fullName: 'RTO Customer', address1: 'Test Road', address2: '', city: 'Delhi', state: 'Delhi', pincode: '110001', country: 'India' },
  } } });
}

for (const repunch of [true, false]) {
  test(`${repunch ? 'repunch' : 'normal'} checkout uses its intended endpoint with the existing discount`, async () => {
    const onOrderCreated = jest.fn();
    axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? trustedIdentity : [] }));
    axios.post.mockResolvedValue({ data: { order: { id: 2, name: '#MA101' } } });
    render(<Provider store={checkoutStore()}><CartDrawer closeDrawer={() => {}} {...(repunch ? { repunchSource: source, onOrderCreated } : {})} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
    expect(screen.getByLabelText('Future date order').disabled).toBe(repunch);
    expect(screen.getByRole('button', { name: 'Create 7-day link' }).disabled).toBe(repunch);
    await waitFor(() => expect(screen.queryByLabelText('Customer ID')?.value).toBe(repunch ? '700' : undefined));
    fireEvent.click(screen.getByRole('button', { name: repunch ? 'Repunch Order' : 'Create Order' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    expect(axios.post.mock.calls[0][0]).toContain(repunch ? `/api/repunch-orders/${source._id}` : '/api/shopify/create-order');
    expect(axios.post.mock.calls[0][1].customerId).toBe(repunch ? '700' : '');
    expect(axios.post.mock.calls[0][1]).toMatchObject({ appliedDiscount: 1474, orderTotal: 1, paymentMode: 'COD', cartItems: [{ variantId: 123, quantity: 1 }] });
    await waitFor(() => expect(onOrderCreated).toHaveBeenCalledTimes(repunch ? 1 : 0));
  });
}

test('repunch checkout replaces a stale RTO identity with the current trusted identity', async () => {
  const currentIdentity = { customerId: '701', customerName: 'Current Customer', contactNumber: '8888888888' };
  const store = checkoutStore();
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? currentIdentity : [] }));
  axios.post.mockResolvedValue({ data: { order: { id: 3, name: '#MA102' } } });

  render(<Provider store={store}><CartDrawer repunchSource={source} closeDrawer={() => {}} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));

  await waitFor(() => expect(screen.getByLabelText('Customer ID').value).toBe('701'));
  expect(screen.getByLabelText('Enter Mobile Number').value).toBe('8888888888');
  expect(screen.getByLabelText('Customer Name').value).toBe('Current Customer');
  expect(screen.queryByText('Customer changed. Create a new 7-day link before sharing.')).toBeNull();
  expect(store.getState().cart.confirmedAddress).toMatchObject({ fullName: 'Current Customer', phone: '8888888888' });

  fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post.mock.calls[0][1]).toMatchObject({
    customerId: '701',
    shippingAddress: { firstName: 'Current', lastName: 'Customer', phone: '8888888888' },
    billingAddress: { firstName: 'Current', lastName: 'Customer', phone: '8888888888' },
  });
});

test('repunch checkout prefills editable payment mode and discount from the original order', async () => {
  const store = createRepunchStore(source);
  store.dispatch(addToCart({ product: { id: 1, title: 'Test Product' }, variant: { id: 123, title: '1 Bottle', price: '1475' }, quantity: 1 }));
  store.dispatch(setConfirmedAddress({ fullName: source.customerName, phone: source.contactNumber, address1: 'Test Road', city: 'Delhi', state: 'Delhi', pincode: '110001', country: 'India' }));
  store.dispatch(setAddressConfirmed(true));
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity')
    ? { ...trustedIdentity, paymentMethod: 'Partial Paid', appliedDiscount: 125.5 }
    : [] }));

  render(<Provider store={store}><CartDrawer repunchSource={source} closeDrawer={() => {}} /></Provider>);

  await waitFor(() => expect(store.getState().cart.paymentMethod).toBe('Partial Paid'));
  expect(store.getState().cart).toMatchObject({
    discountType: 'amount',
    discountValue: '125.5',
    appliedDiscount: 125.5,
    transactionId: '',
  });
  fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
  await screen.findByText('Select Payment Method');
  const paymentSelect = screen.getAllByRole('combobox').find((element) => element.textContent === 'Partial Paid');
  expect(paymentSelect).toBeTruthy();
  fireEvent.mouseDown(paymentSelect);
  fireEvent.click(screen.getByRole('option', { name: 'COD' }));
  expect(store.getState().cart.paymentMethod).toBe('COD');
});

test('normal checkout still warns when customer details invalidate a 7-day link', async () => {
  render(<Provider store={checkoutStore()}><CartDrawer closeDrawer={() => {}} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
  fireEvent.change(screen.getByLabelText('Enter Mobile Number'), { target: { value: '8888888888' } });
  await screen.findByText('Customer changed. Create a new 7-day link before sharing.');
});

test('repunch checkout preserves every word in a multi-word customer name', async () => {
  const multiWordIdentity = { customerId: '702', customerName: 'Mary Jane Watson', contactNumber: '8888888888' };
  const store = checkoutStore();
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? multiWordIdentity : [] }));
  axios.post.mockResolvedValue({ data: { order: { id: 4, name: '#MA103' } } });

  render(<Provider store={store}><CartDrawer repunchSource={source} closeDrawer={() => {}} /></Provider>);
  fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
  await waitFor(() => expect(screen.getByLabelText('Customer Name').value).toBe('Mary Jane Watson'));

  fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post.mock.calls[0][1]).toMatchObject({
    shippingAddress: { firstName: 'Mary', lastName: 'Jane Watson' },
    billingAddress: { firstName: 'Mary', lastName: 'Jane Watson' },
  });
});

test('uncertain checkout shows the error and prevents a second submission', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? trustedIdentity : [] }));
  axios.post.mockRejectedValue({ response: { status: 409, data: { message: 'Check Shopify before retrying.', orderOutcomeUncertain: true } } });
  try {
    render(<Provider store={checkoutStore()}><CartDrawer repunchSource={source} closeDrawer={() => {}} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
    await waitFor(() => expect(screen.getByLabelText('Customer ID').value).toBe('700'));
    fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
    await screen.findByText('Check Shopify before retrying.');
    expect(screen.getByRole('button', { name: 'Repunch Order' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
    expect(axios.post).toHaveBeenCalledTimes(1);
  } finally { errorLog.mockRestore(); }
});

test('pre-creation identity failure shows the error without locking retry', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  axios.post.mockRejectedValue({ response: { status: 503, data: { message: 'Shopify is temporarily throttling customer verification. Please wait and retry.', orderOutcomeUncertain: false, retryable: true } } });
  try {
    render(<Provider store={checkoutStore()}><CartDrawer repunchSource={source} closeDrawer={() => {}} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
    await waitFor(() => expect(screen.getByLabelText('Customer ID').value).toBe('700'));
    fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
    await screen.findByText('Shopify is temporarily throttling customer verification. Please wait and retry.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Repunch Order' }).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Repunch Order' }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(2));
  } finally { errorLog.mockRestore(); }
});

test('RTO and repunched tabs show source/replacement links and prevent duplicate actions', async () => {
  axios.get.mockImplementation((_url, config) => Promise.resolve({ data: { total: 1, data: config?.params?.tab === 'repunched' ? [history] : [{ ...source, repunch: { status: 'completed', replacementOrder: history.replacementOrder } }] } }));
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RepunchOrdersPage /></MemoryRouter>);
  await screen.findByText('#MA100');
  expect(screen.getByRole('tab', { name: 'Your Orders' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tab', { name: 'All RTO Orders' })).toBeTruthy();
  expect(axios.get.mock.calls[0][1].params.tab).toBe('mine');
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  expect(screen.queryByText(/Tracking source:/i)).toBeNull();
  expect(screen.getByText('RTO order / date').closest('th')).toHaveClass('MuiTableCell-alignCenter');
  expect(screen.getByText('Sales Expert')).toBeTruthy();
  expect(screen.getByText('Sales Expert').closest('td')).toHaveClass('MuiTableCell-alignCenter');
  expect(screen.getByText('Repunched as #MA101')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Repunch Order' }).disabled).toBe(true);
  expect(axios.get.mock.calls[0][1].params.dateFrom).toBe('');
  fireEvent.click(screen.getByRole('tab', { name: 'Repunched Orders' }));
  await screen.findByText('#MA101');
  expect(screen.getByText('Original RTO order').closest('th')).toHaveClass('MuiTableCell-alignCenter');
  expect(screen.getByText('#MA101').closest('td')).toHaveClass('MuiTableCell-alignCenter');
  // The original order has its own column; it is not repeated under the repunched order.
  expect(screen.queryByText('For #MA100')).toBeNull();
  expect(screen.getByText('#MA100').closest('td')).not.toBe(screen.getByText('#MA101').closest('td'));
  expect(screen.getByText('Ops Agent')).toBeTruthy();
  expect(screen.getByText('₹1.00')).toBeTruthy();
});

test('a targeted RTO Management search opens all orders instead of personal orders', async () => {
  axios.get.mockResolvedValue({ data: { total: 1, data: [source] } });
  render(
    <MemoryRouter
      initialEntries={['/operations/repunch-order?search=%23MA100']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <RepunchOrdersPage />
    </MemoryRouter>
  );

  await screen.findByText('#MA100');
  expect(screen.getByRole('tab', { name: 'All RTO Orders' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tab', { name: 'Your Orders' }).getAttribute('aria-selected')).toBe('false');
  expect(axios.get.mock.calls[0][1].params).toMatchObject({ tab: 'rto', search: '#MA100' });
});

test('personal empty state describes credited orders instead of order creation', async () => {
  axios.get.mockResolvedValue({ data: { total: 0, data: [] } });
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RepunchOrdersPage /></MemoryRouter>);

  expect(await screen.findByText('No RTO orders credited to you match these filters.')).toBeTruthy();
  expect(screen.queryByText(/created by you/i)).toBeNull();
});

test('a stale Retention Agent tab switches to all orders when the session is now Operations', async () => {
  axios.get
    .mockRejectedValueOnce({ response: { status: 403, data: { message: 'Operations users can view all RTO orders.' } } })
    .mockResolvedValueOnce({ data: { total: 1, data: [source] } });

  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RepunchOrdersPage /></MemoryRouter>);

  await screen.findByText('#MA100');
  expect(axios.get).toHaveBeenCalledTimes(2);
  expect(axios.get.mock.calls[0][1].params.tab).toBe('mine');
  expect(axios.get.mock.calls[1][1].params.tab).toBe('rto');
  expect(screen.queryByRole('tab', { name: 'Your Orders' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'All RTO Orders' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.queryByText('Operations users can view all RTO orders.')).toBeNull();
});

test.each(['Operations', 'Admin', 'Super Admin', 'Developer', 'Manager'])(
  '%s users see all RTO orders without a personal-orders tab',
  async (role) => {
    sessionStorage.setItem('user', JSON.stringify({ fullName: `${role} User`, role }));
    axios.get.mockResolvedValue({ data: { total: 1, data: [source] } });
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RepunchOrdersPage /></MemoryRouter>);
    await screen.findByText('#MA100');
    expect(screen.queryByRole('tab', { name: 'Your Orders' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'All RTO Orders' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Repunched Orders' })).toBeTruthy();
    expect(axios.get.mock.calls[0][1].params.tab).toBe('rto');
  }
);

test('prefill uses current sellable catalog prices and flags missing original variants', async () => {
  const store = createRepunchStore(source);
  const product = { id: 8, title: 'Current Product', variants: [{ id: 123, title: '1 Bottle', price: '1500', inventory_quantity: 10 }] };
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/customer-identity') ? trustedIdentity : [product] }));
  render(<Provider store={store}><CartDrawer repunchSource={{ ...source, products: [{ variant_id: 123, title: 'Current Product', quantity: 2, price: 1000 }, { variant_id: 999, title: 'Unavailable Product', quantity: 1 }] }} closeDrawer={() => {}} /></Provider>);
  await screen.findByText(/Unavailable products were not added: Unavailable Product/);
  expect(store.getState().cart.cart).toHaveLength(1);
  expect(store.getState().cart.cart[0]).toMatchObject({ variant: { id: 123, price: '1500' }, quantity: 2 });
});

test('a failed list load is visible and can be retried', async () => {
  axios.get.mockRejectedValueOnce({ response: { data: { message: 'Could not load orders' } } });
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><RepunchOrdersPage /></MemoryRouter>);
  await screen.findByText('Could not load orders');
  axios.get.mockResolvedValue({ data: { data: [source], total: 1 } });
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('#MA100');
  expect(screen.getByRole('button', { name: 'Repunch Order' }).disabled).toBe(false);
});

for (const repunch of [true, false]) {
  test(`${repunch ? 'repunch' : 'normal'} customer fields apply the intended editing restrictions`, async () => {
    const store = createRepunchStore(source);
    store.dispatch(addToCart({ product: { id: 1, title: 'Test Product' }, variant: { id: 123, title: '1 Bottle', price: '1475' }, quantity: 1 }));
    render(<Provider store={store}><CartDrawer closeDrawer={() => {}} {...(repunch ? { repunchSource: source } : {})} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
    for (const label of ['Enter Mobile Number', 'Full Name', 'Phone']) {
      expect(screen.getByLabelText(label).readOnly).toBe(repunch);
    }
    expect(screen.getByRole('button', { name: 'Check' }).disabled).toBe(repunch);
    expect(screen.queryByLabelText('Customer Name')?.value).toBe(repunch ? source.customerName : undefined);
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Different Customer' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '8888888888' } });
    expect(store.getState().cart.newAddress.fullName).toBe(repunch ? source.customerName : 'Different Customer');
    expect(store.getState().cart.newAddress.phone).toBe(repunch ? source.contactNumber : '8888888888');
    fireEvent.click(screen.getByRole('button', { name: 'Reset checkout' }));
    expect(store.getState().cart.phoneNumber).toBe(repunch ? source.contactNumber : '');
    expect(store.getState().cart.customerName).toBe(repunch ? source.customerName : '');
    expect(store.getState().cart.newAddress.fullName).toBe(repunch ? source.customerName : 'Different Customer');
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
  });
}

test('customer lookup failure is visible, retryable, and restores the verified customer state', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  const store = checkoutStore();
  const savedAddress = {
    id: 77,
    fullName: 'Saved Customer',
    phone: '9999999999',
    address1: 'Saved Road',
    address2: 'Block A',
    city: 'Delhi',
    state: 'Delhi',
    country: 'India',
    pincode: '110001',
  };
  store.dispatch(setCustomerId('verified-customer'));
  store.dispatch(setCustomerName('Saved Customer'));
  store.dispatch(setAddresses([savedAddress]));
  let customerChecks = 0;
  axios.get.mockImplementation((url) => {
    if (url.includes('/api/shopify/products')) return Promise.resolve({ data: [] });
    if (url.includes('/api/shopify/customer-orders')) {
      return Promise.resolve({
        data: {
          addresses: [{ ...savedAddress, id: 88, address1: 'Partially loaded road' }],
          lastPaymentMethod: 'COD',
        },
      });
    }
    if (url.includes('/api/shopify/customer?phone=')) {
      customerChecks += 1;
      if (customerChecks === 1) {
        return Promise.reject({
          response: { data: { message: 'Shopify phone-owner verification failed.' } },
        });
      }
      return Promise.resolve({
        data: { id: 'verified-customer', first_name: 'Saved', last_name: 'Customer' },
      });
    }
    return Promise.resolve({ data: [] });
  });

  try {
    render(<Provider store={store}><CartDrawer closeDrawer={() => {}} /></Provider>);
    fireEvent.click(screen.getByRole('button', { name: /^Payment$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Check$/i }));

    await screen.findByText(/Shopify phone-owner verification failed.*Please retry/i);
    expect(store.getState().cart.customerId).toBe('verified-customer');
    expect(store.getState().cart.customerName).toBe('Saved Customer');
    expect(store.getState().cart.addresses).toEqual([savedAddress]);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(customerChecks).toBe(2));
    await waitFor(() => expect(screen.queryByText(/phone-owner verification failed/i)).toBeNull());
    expect(store.getState().cart.customerId).toBe('verified-customer');
  } finally {
    errorLog.mockRestore();
  }
});
