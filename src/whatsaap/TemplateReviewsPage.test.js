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

test('standard pagination supports next, previous, page sizes and filter resets', async () => {
  const next = 'abcdefabcdefabcdefabcdef';
  axios.get.mockImplementation((url, config) => Promise.resolve({ data: {
    ...data, next: config.params.before ? null : next,
  } }));
  render(<TemplateReviewsPage />);
  await screen.findByRole('button', { name: 'View review' });
  expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 30 });
  expect(screen.getByRole('button', { name: 'Go to previous page' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  await screen.findByText('Page 2 · 1 template');
  expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 30, before: next });
  expect(screen.getByRole('button', { name: 'Go to next page' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Go to previous page' }));
  await screen.findByText('Page 1 · 1 template');
  expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 30 });
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  await screen.findByText('Page 2 · 1 template');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Rows per page/ }));
  fireEvent.click(screen.getByRole('option', { name: '10' }));
  await screen.findByText('Page 1 · 1 template');
  expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 10 });
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
  await screen.findByText('Page 2 · 1 template');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Review status' }));
  fireEvent.click(screen.getByRole('option', { name: 'Monitoring' }));
  await screen.findByText('Page 1 · 1 template');
  expect(axios.get.mock.calls.at(-1)[1].params).toEqual({ limit: 10, state: 'watching' });
});

test('changing filters ignores a delayed old response and errors clear stale rows', async () => {
  let resolveOld;
  axios.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  render(<TemplateReviewsPage />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Review status' }));
  fireEvent.click(screen.getByRole('option', { name: 'Monitoring' }));
  await screen.findByText('order_update');
  expect(axios.get.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => resolveOld({ data: { ...data, items: [{ ...item, original: { ...item.original, name: 'stale_filter' } }] } }));
  expect(screen.queryByText('stale_filter')).toBeNull();
  axios.get.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('Reviews could not be loaded. Please retry.');
  expect(screen.queryByText('order_update')).toBeNull();
  expect(screen.getByRole('button', { name: 'Go to next page' }).disabled).toBe(true);
  axios.get.mockResolvedValueOnce({ data: { ...data, items: [], next: null } });
  fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Refresh' }));
  await screen.findByText('No templates match this view.');
  expect(screen.getByText('Page 1 · 0 templates')).toBeTruthy();
});

test.each(['needs_context', 'draft_queued', 'submit_queued', 'cooldown'])('can dismiss %s while paused without resuming automation', async state => {
  axios.get.mockResolvedValue({ data: { ...data, control: { enabled: false, baselineDone: true }, items: [{ ...item, state }] } });
  const view = render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  const dismiss = within(screen.getByRole('dialog')).getByRole('button', { name: 'Dismiss' });
  expect(dismiss.disabled).toBe(false);
  fireEvent.click(dismiss);
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  expect(axios.post.mock.calls[0][0]).toContain(`/${item._id}/dismiss`);
  expect(axios.post.mock.calls[0][1]).toEqual({ version: item.version });
  expect(axios.post.mock.calls.some(([url]) => url.endsWith('/monitor'))).toBe(false);
  view.unmount();
});

test('review displays latest source content and the incomplete-provider warning', async () => {
  axios.get.mockResolvedValue({ data: { ...data, items: [{ ...item,
    source: { ...item.original, components: [{ type: 'BODY', text: 'Updated provider body {{1}}.' }] },
    providerIssue: 'Provider content is incomplete. Automatic work waits for a complete template.',
  }] } });
  render(<TemplateReviewsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'View review' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Updated provider body {{1}}.')).toBeTruthy();
  expect(dialog.getByText(/Provider content is incomplete/)).toBeTruthy();
});
