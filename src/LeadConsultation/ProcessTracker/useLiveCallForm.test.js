import React from 'react';
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react';
import useLiveCallForm from './useLiveCallForm';
import CallAutofillStatus from './CallAutofillStatus';
beforeEach(()=>jest.useFakeTimers()); afterEach(()=>jest.useRealTimers());
const flush = async()=>{ await act(async()=>{ await Promise.resolve(); await Promise.resolve(); }); };
test('refreshes untouched fields but preserves local edits and sends only changed fields',async()=>{
  const api={get:jest.fn().mockResolvedValue({data:[{presales:{hba1c:'7.2',dietType:'Vegetarian'}}]}),post:jest.fn().mockResolvedValue({data:{}})}, onData=jest.fn();
  const {result}=renderHook(()=>useLiveCallForm({api,customerId:'one',section:'presales',onData})); await flush();
  expect(onData).toHaveBeenLastCalledWith({hba1c:'7.2',dietType:'Vegetarian'});
  act(()=>result.current.markEdited('dietType'));
  api.get.mockResolvedValue({data:[{presales:{hba1c:'7.4',dietType:'Vegan',fastingSugar:'142'}}]});
  await act(async()=>{jest.advanceTimersByTime(30000);}); await flush();
  expect(onData).toHaveBeenLastCalledWith({hba1c:'7.4',fastingSugar:'142'});
  await act(async()=>{await result.current.save({dietType:'Non-vegetarian'});});
  expect(api.post).toHaveBeenCalledWith('/api/consultation-details',{customerId:'one',presales:{dietType:'Non-vegetarian'}});
});
test('ignores old-patient fetches after the selection changes',async()=>{
  let old; const api={get:jest.fn().mockImplementationOnce(()=>new Promise(r=>old=r)).mockResolvedValue({data:[{consultation:{sideEffects:'No'}}]}),post:jest.fn()}, onData=jest.fn();
  const {rerender}=renderHook(({customerId})=>useLiveCallForm({api,customerId,section:'consultation',onData}),{initialProps:{customerId:'one'}});
  rerender({customerId:'two'}); await flush(); await act(async()=>old({data:[{consultation:{sideEffects:'Yes'}}]}));
  expect(onData).toHaveBeenCalledTimes(1); expect(onData).toHaveBeenCalledWith({sideEffects:'No'});
});
test('serializes manual saves so keystrokes do not race each other',async()=>{
  let release; const api={get:jest.fn().mockResolvedValue({data:[]}),post:jest.fn().mockImplementationOnce(()=>new Promise(r=>release=r)).mockResolvedValue({data:{}})};
  const {result}=renderHook(()=>useLiveCallForm({api,customerId:'one',section:'presales',onData:()=>{}})); await flush();
  let first,second; act(()=>{first=result.current.save({weight:7});second=result.current.save({weight:78});}); await flush();
  expect(api.post).toHaveBeenCalledTimes(1);
  await act(async()=>{release({data:{}});await first;await second;}); expect(api.post).toHaveBeenCalledTimes(2);
  expect(api.post.mock.calls[1][1].presales).toEqual({weight:78});
});
test('shows provisional values and original evidence without rendering HTML, with explicit confirmation',()=>{
  const field={source:'ai',field:'presales.fastingSugar',label:'Fasting Sugar',value:'142',reviewStatus:'needs_check',confidence:.7,callStartedAt:new Date().toISOString(),evidence:[{lineId:'L0002',quote:'<script>bad()</script> fasting 142'}]}, onConfirm=jest.fn();
  render(<CallAutofillStatus provenance={{presales_fastingSugar:field}} onConfirm={onConfirm}/>);
  expect(screen.getByText(/70% recognition confidence/)).toBeInTheDocument();
  expect(screen.getByText(/<script>bad/)).toBeInTheDocument(); expect(document.querySelector('script')).toBeNull();
  fireEvent.click(screen.getByText('Mark checked')); expect(onConfirm).toHaveBeenCalledWith(field);
});
