import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import axios from 'axios';
import RetentionFollowUp from './RetentionFollowUp';
jest.mock('axios',()=>({get:jest.fn(),post:jest.fn(),put:jest.fn()}));
jest.mock('../../LeadConsultation/PatientAnalysisPanel',()=>()=>null);

beforeEach(()=>{
  jest.resetAllMocks();
  jest.spyOn(window,'alert').mockImplementation(()=>{});
  jest.spyOn(console,'error').mockImplementation(()=>{});
  axios.get.mockResolvedValue({data:{followUps:[{date:'2026-12-10',takingSupplements:'',sendingGlucometerPhotos:'',hba1cTestDone:'',hba1cValue:'',drop:'',currentSugar:{fasting:'',pp:''},note:'Existing note',reports:[]}]}});
  axios.post.mockImplementation(url=>Promise.resolve({data:url.endsWith('/url')?{uploadUrl:'https://storage.test/upload',url:'https://storage.test/report.pdf',key:'report.pdf'}:{}}));
  axios.put.mockResolvedValue({});
});
afterEach(()=>jest.restoreAllMocks());
async function start(){render(<RetentionFollowUp contactNumber="9000000000"/>);await screen.findByDisplayValue('Existing note');return document.querySelector('input[type=file]');}
const pdf=()=>new File(['report'],'report.pdf',{type:'application/pdf'});
const upload=input=>fireEvent.change(input,{target:{files:[pdf()]}});

test('presign failure is visible, keeps existing follow-up and permits retry',async()=>{
  const input=await start();
  axios.post.mockRejectedValueOnce({response:{data:{message:'Upload permission denied'}}});
  upload(input);
  await waitFor(()=>expect(window.alert).toHaveBeenCalledWith('Upload permission denied'));
  expect(axios.put).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('Existing note')).toBeTruthy();
  expect(screen.getByRole('button',{name:'View reports'}).disabled).toBe(true);
  expect(input.disabled).toBe(false);
  upload(input);
  await waitFor(()=>expect(screen.getByRole('button',{name:'View report'}).disabled).toBe(false));
  expect(axios.put).toHaveBeenCalledTimes(1);
  expect(axios.put).toHaveBeenCalledWith('https://storage.test/upload',expect.any(File),expect.objectContaining({withCredentials:false}));
});

test('storage failure never persists a report and does not discard existing notes',async()=>{
  const input=await start();
  axios.put.mockRejectedValueOnce(new Error('Storage unavailable'));
  upload(input);
  await waitFor(()=>expect(window.alert).toHaveBeenCalledWith('Storage unavailable'));
  expect(axios.post.mock.calls.filter(([url])=>url.endsWith('/save-followups'))).toHaveLength(0);
  expect(screen.getByRole('button',{name:'View reports'}).disabled).toBe(true);
  expect(screen.getByDisplayValue('Existing note')).toBeTruthy();
  expect(input.disabled).toBe(false);
});

test('metadata-save failure stays unsaved; retry saves the existing report without uploading again',async()=>{
  const input=await start();let saveCount=0;
  axios.post.mockImplementation(url=>{
    if(url.endsWith('/url'))return Promise.resolve({data:{uploadUrl:'https://storage.test/upload',url:'https://storage.test/report.pdf',key:'report.pdf'}});
    if(++saveCount===1)return Promise.reject(new Error('Database unavailable'));
    return Promise.resolve({data:{}});
  });
  upload(input);
  await waitFor(()=>expect(window.alert).toHaveBeenCalled());
  expect(screen.getByText('Not saved')).toBeTruthy();
  expect(screen.queryByText('Saved')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Retry save'}));
  await screen.findByText('Saved');
  expect(axios.put).toHaveBeenCalledTimes(1);
  expect(axios.post.mock.calls.filter(([url])=>url.endsWith('/url'))).toHaveLength(1);
  const saves=axios.post.mock.calls.filter(([url])=>url.endsWith('/save-followups'));
  expect(saves).toHaveLength(2);
  expect(saves[1][1].followUps[0].reports).toHaveLength(1);
  expect(saves[1][1].followUps[0].reports[0].url).toBe('https://storage.test/report.pdf');
});

test('unsupported and oversized files are rejected before any network upload',async()=>{
  const input=await start();
  fireEvent.change(input,{target:{files:[new File(['bad'],'bad.exe',{type:'application/octet-stream'})]}});
  const large=pdf();Object.defineProperty(large,'size',{value:15*1024*1024+1});
  fireEvent.change(input,{target:{files:[large]}});
  expect(window.alert).toHaveBeenCalledTimes(2);
  expect(axios.post).not.toHaveBeenCalled();
  expect(axios.put).not.toHaveBeenCalled();
});
