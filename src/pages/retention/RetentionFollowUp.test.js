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

const id = (iso) => `${Math.floor(Date.parse(iso) / 1000).toString(16)}0000000000000000`;
const card = (note, created, extra = {}) => ({ _id: id(created), date: "", note,
  currentSugar: { fasting: "", pp: "" }, takingSupplements: "", sendingGlucometerPhotos: "", hba1cTestDone: "", drop: "", ...extra });

const august = card("August, no date", "2026-08-10T10:00:00Z");
const november = card("November, dated", "2026-11-20T10:00:00Z", { date: "2026-11-20" });
// Filled today from an older call.
const fromCall = card("AI, 5 November call", "2026-12-10T10:00:00Z",
  { date: "2026-11-05", autofill: { source: "ai", callStartedAt: "2026-11-05T10:00:00Z", transcriptId: "t1" } });

test.each([
  ["stored oldest first", [august, november, fromCall]],
  ["stored newest first", [november, fromCall, august]],
])("shows the latest card on top, whether %s", async (_name, followUps) => {
  axios.get.mockResolvedValue({ data: { followUps } });
  render(<RetentionFollowUp contactNumber="9999999999" />);
  const notes = async () => (await screen.findAllByLabelText(/Notes & remarks/)).map((field) => field.value);
  await screen.findByDisplayValue("November, dated");
  expect(await notes()).toEqual(["November, dated", "AI, 5 November call", "August, no date"]);
  expect(screen.getByDisplayValue("November, dated")).toBeEnabled();
  expect(screen.getByDisplayValue("August, no date")).toBeDisabled();
});

test("an AI card under the agent's newer card can still be corrected and deleted", async () => {
  // The agent wrote their card after the call started, with a date a few days ahead.
  const typed = card("Next call planned", "2026-12-10T11:00:00Z", { date: "2026-12-15" });
  const older = card("Last week", "2026-12-01T10:00:00Z", { date: "2026-12-01" });
  const ai = card("Heard on the call", "2026-12-10T10:45:00Z",
    { date: "2026-12-10", autofill: { source: "ai", callStartedAt: "2026-12-10T10:30:00Z", transcriptId: "t2" } });
  axios.get.mockResolvedValue({ data: { followUps: [older, ai, typed] } });
  axios.post.mockResolvedValue({ data: {} });
  render(<RetentionFollowUp contactNumber="9999999999" />);
  expect(await screen.findByDisplayValue("Heard on the call")).toBeEnabled();
  expect(screen.getByDisplayValue("Next call planned")).toBeEnabled();
  expect(screen.getByDisplayValue("Last week")).toBeDisabled();
  const buttons = screen.getAllByRole("button", { name: "Delete follow-up" });
  expect(buttons).toHaveLength(2);
  fireEvent.click(buttons[1]);
  expect(screen.queryByDisplayValue("Heard on the call")).toBeNull();
  expect(axios.post.mock.calls.at(-1)[1].followUps.map((f) => f.note)).toEqual(["Next call planned", "Last week"]);
});
