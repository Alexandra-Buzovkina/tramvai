import { createEvent, createReducer } from '@tramvai/state';
import { markSyncable } from '@tramvai/module-realtime-sync';
import { createRgaState, toCrdtTextEnvelope, type CrdtTextEnvelope } from '@tramvai/module-realtime-sync';

export const setCollaborativeText = createEvent<CrdtTextEnvelope>('collaborative-text/set');

export const collaborativeTextReducer = markSyncable(
  createReducer('collaborative-text', toCrdtTextEnvelope(createRgaState('', 'init'))).on(
    setCollaborativeText,
    (_state, payload) => payload
  ),
  { namespace: 'realtime-sync-example', conflictStrategy: 'crdt' }
);
