import { createEvent, createReducer } from '@tramvai/state';
import { markSyncable } from '@tramvai/module-realtime-sync';

export const setSharedMessage = createEvent<string>('shared-message/set');

export interface SharedMessageState {
  text: string;
  updatedBy: string;
}

export const sharedMessageReducer = markSyncable(
  createReducer('shared-message', { text: 'hello', updatedBy: 'init' } as SharedMessageState).on(
    setSharedMessage,
    (_state, text) => ({
      text,
      updatedBy: 'sender',
    })
  )
);
