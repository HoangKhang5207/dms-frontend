import { useCallback, useEffect, useRef, useState } from 'react';
import { agenticErrorMessage, validateProjectEnvelope } from './projectResults';

export function useAgenticRequest(onDenied, refresh) {
  const controllerRef = useRef(null);
  const onDeniedRef = useRef(onDenied);
  const refreshRef = useRef(refresh);
  onDeniedRef.current = onDenied;
  refreshRef.current = refresh;

  const [state, setState] = useState({ loading: false, data: null, error: null });

  const abort = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);

  useEffect(() => abort, [abort]);

  const run = useCallback(async (fn, validator = validateProjectEnvelope) => {
    abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ loading: true, data: null, error: null });
    try {
      const raw = await fn(controller.signal);
      if (controller.signal.aborted) return null;
      const valid = validator ? validator(raw) : raw;
      if (!controller.signal.aborted) setState({ loading: false, data: valid, error: null });
      return valid;
    } catch (error) {
      if (controller.signal.aborted) return null;
      const msg = agenticErrorMessage(error);
      if (error.response?.status === 403) {
        setState({ loading: false, data: null, error: null });
        if (onDeniedRef.current) onDeniedRef.current(msg);
        if (refreshRef.current) refreshRef.current();
      } else {
        setState({ loading: false, data: null, error: msg });
      }
      return null;
    }
  }, [abort]);

  const reset = useCallback(() => setState({ loading: false, data: null, error: null }), []);

  return { ...state, run, abort, reset };
}
