import React from 'react';
import { useSelector } from '@tramvai/state';
import { sharedMessageReducer } from '../../shared/syncStore';

export const Receiver = () => {
  const state = useSelector(sharedMessageReducer as any, (s: any) => s);

  return (
    <div>
      <h3>Receiver Child App</h3>
      <p>Shared text: {state?.text}</p>
      <p>Last update source: {state?.updatedBy}</p>
    </div>
  );
};
