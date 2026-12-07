import React from 'react';
import { useDispatch, useSelector } from '@tramvai/state';
import { setSharedMessage, sharedMessageReducer } from '../../shared/syncStore';

export const Sender = () => {
  const dispatch = useDispatch();
  const state = useSelector(sharedMessageReducer as any, (s: any) => s);

  return (
    <div>
      <h3>Sender Child App</h3>
      <p>Shared text: {state?.text}</p>
      <button type="button" onClick={() => dispatch(setSharedMessage(`updated at ${Date.now()}`))}>
        Update shared store
      </button>
    </div>
  );
};
