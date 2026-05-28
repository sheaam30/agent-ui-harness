'use client';
import { useState, useRef, useCallback } from 'react';
import type { JsonPatchOp } from '../types/agui';

/**
 * Apply a single RFC 6902 JSON Patch operation to an object.
 * Handles paths up to 2 levels deep: /key and /key/subkey.
 */
function applyJsonPatch<T extends object>(state: T, op: JsonPatchOp): T {
  const parts = op.path.split('/').filter(Boolean); // e.g. ['overallRisk'] or ['clauseActions', 'Indemnification']

  if (parts.length === 0) return state;

  if (parts.length === 1) {
    const key = parts[0] as keyof T;
    if (op.op === 'remove') {
      const next = { ...state };
      delete next[key];
      return next;
    }
    // add or replace
    return { ...state, [key]: op.value };
  }

  if (parts.length === 2) {
    const key = parts[0] as keyof T;
    const subKey = parts[1];
    const parent = (state[key] ?? {}) as Record<string, unknown>;

    if (op.op === 'remove') {
      const nextParent = { ...parent };
      delete nextParent[subKey];
      return { ...state, [key]: nextParent };
    }
    // add or replace
    return { ...state, [key]: { ...parent, [subKey]: op.value } };
  }

  // Paths deeper than 2 levels are not handled — return unchanged
  return state;
}

export function usePageAgentState<T extends object>(initialState: T): {
  state: T;
  patchState: (patch: Partial<T>) => void;
  applyDelta: (delta: JsonPatchOp[]) => void;
  getSnapshot: () => T;
} {
  const [state, setState] = useState<T>(initialState);

  // Keep a ref always in sync so getSnapshot never has a stale closure
  const stateRef = useRef<T>(initialState);

  const patchState = useCallback((patch: Partial<T>) => {
    setState(prev => {
      const next = { ...prev, ...patch };
      stateRef.current = next;
      return next;
    });
  }, []);

  const applyDelta = useCallback((delta: JsonPatchOp[]) => {
    setState(prev => {
      let next = prev;
      for (const op of delta) {
        next = applyJsonPatch(next, op);
      }
      stateRef.current = next;
      return next;
    });
  }, []);

  const getSnapshot = useCallback((): T => {
    return stateRef.current;
  }, []);

  return { state, patchState, applyDelta, getSnapshot };
}
