import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import TemplateReviewsPage, { ChangedText } from './TemplateReviewsPage';
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
const item = {
  _id: '123456789012345678901234', version: 2, state: 'review', attempts: [],
  context: 'Customer requested an update on an existing order.',
  draft: 'Update for order {{1}}.',
  original: { name: 'order_update', language: 'en', components: [{ type: 'BODY', text: 'Order {{1}}.' }] },
  lastCategory: 'MARKETING', lastStatus: 'APPROVED',
};
const data = { items: [item], configured: true, submissionVerified: true, control: { enabled: true, baselineDone: true } };
beforeEach(() => { jest.resetAllMocks(); axios.get.mockResolvedValue({ data }); axios.post.mockResolvedValue({ data: { success: true } }); });
test('revisions remain visible without an approval button or confirmation checkbox', async () => {
  render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  expect(screen.queryByRole('button', { name: 'Approve & Submit' })).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByLabelText('Edit proposed body')).toBeNull();
  expect(screen.getByText('Eligible revisions are submitted automatically. No approval is needed.')).toBeTruthy();
  expect(screen.getByText('Revised body · changes highlighted')).toBeTruthy();
  expect(axios.post).not.toHaveBeenCalled();
});
test('failed context save stays visible inside the dialog and prevents duplicate requests', async () => {
  axios.get.mockResolvedValue({ data: { ...data, items: [{ ...item, state: 'needs_context' }] } });
  let reject;
  axios.post.mockImplementation(() => new Promise((resolve, fail) => { reject = fail; }));
  render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  const submit = screen.getByRole('button', { name: 'Save context & start automation' });
  fireEvent.click(submit); fireEvent.click(submit);
  expect(axios.post).toHaveBeenCalledTimes(1); expect(submit.disabled).toBe(true);
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/draft'), { version: 2, context: item.context }, expect.any(Object));
  await act(async () => reject({ response: { data: { message: 'Review changed. Refresh before continuing.' } } }));
  expect(within(screen.getByRole('dialog')).getByText('Review changed. Refresh before continuing.')).toBeTruthy();
});
test('providing missing context queues automatic eligibility evaluation without an approval action', async () => {
  axios.get.mockResolvedValue({ data: { ...data, items: [{ ...item, state: 'needs_context', context: '' }] } });
  render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  const save = screen.getByRole('button', { name: 'Save context & start automation' });
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Actual service context'), { target: { value: item.context } });
  fireEvent.click(save);
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post.mock.calls[0][0]).toContain('/draft');
});
test('an old page response cannot overwrite the current page and unmount cancels requests', async () => {
  let oldResolve; let firstSignal;
  axios.get.mockImplementationOnce((url, config) => { firstSignal = config.signal; return new Promise(resolve => { oldResolve = resolve; }); });
  const view = render(<TemplateReviewsPage />);
  view.unmount();
  expect(firstSignal.aborted).toBe(true);
  render(<TemplateReviewsPage />);
  await screen.findByText('order_update');
  await act(async () => oldResolve({ data: { ...data, items: [{ ...item, original: { ...item.original, name: 'stale_order' } }] } }));
  expect(screen.queryByText('stale_order')).toBeNull();
});
test('unverified provider cannot submit and differences render as text, not HTML', async () => {
  axios.get.mockResolvedValue({ data: { ...data, submissionVerified: false } });
  render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  expect(screen.getByText(/Submission is locked until the TrustSignal creation contract is verified/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Approve & Submit' })).toBeNull();
  expect(axios.post).not.toHaveBeenCalled();
  render(<ChangedText original="Before" revised="<script>example</script>" />);
  expect(screen.getByText('<script>example</script>')).toBeTruthy();
});
