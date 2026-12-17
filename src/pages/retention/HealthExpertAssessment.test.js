import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import DietAssessment from './HealthExpertAssessment';

jest.mock('axios', () => ({ put: jest.fn() }));
const lead = { _id: 'lead-1', name: 'Customer', workspaceAccess: { canViewDiet: true }, healthExpertDietAssessment: { notes: 'Keep notes', nextFollowUpDate: '2026-12-18' } };
beforeEach(() => jest.clearAllMocks());

test('opens diet creation for the selected customer without submitting the assessment', () => {
  const createPlan = jest.fn();
  render(<DietAssessment lead={lead} onSaved={jest.fn()} onCreateDietPlan={createPlan} />);
  expect(screen.getByLabelText('Other preferences / notes').value).toBe('Keep notes');
  fireEvent.click(screen.getByRole('button', { name: 'Create diet plan' }));
  expect(createPlan).toHaveBeenCalledWith(lead);
  expect(axios.put).not.toHaveBeenCalled();
});

test('failed independent date save restores the saved date and preserves notes', async () => {
  axios.put.mockRejectedValueOnce({ response: { data: { message: 'Please retry saving the date.' } } });
  const onSaved = jest.fn();
  render(<DietAssessment lead={lead} onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText('Next follow-up date'), { target: { value: '2026-12-20' } });
  await screen.findByText('Please retry saving the date.');
  expect(screen.getByLabelText('Next follow-up date').value).toBe('2026-12-18');
  expect(screen.getByLabelText('Other preferences / notes').value).toBe('Keep notes');
  expect(onSaved).not.toHaveBeenCalled();
});

test('clearing the date sends the independent endpoint and applies the saved result', async () => {
  const item = { healthExpertDietAssessment: { ...lead.healthExpertDietAssessment, nextFollowUpDate: '' } };
  axios.put.mockResolvedValueOnce({ data: { item } });
  const onSaved = jest.fn();
  render(<DietAssessment lead={lead} onSaved={onSaved} />);
  fireEvent.change(screen.getByLabelText('Next follow-up date'), { target: { value: '' } });
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(item));
  expect(axios.put).toHaveBeenCalledWith(expect.stringMatching(/\/api\/health-expert\/leads\/lead-1\/diet-assessment\/next-follow-up-date$/), { date: '' }, { withCredentials: true });
});
