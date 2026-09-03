import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
} from 'react';
import { useQuery } from '@tanstack/react-query';

import type { WaferSummary } from '../../shared/contracts.js';
import { errorMessage } from './api.js';
import { useAuth } from './auth.js';
import { formatDateTime, Icon } from './ui.js';

interface WaferPickerProps {
  initialSequence?: number | null;
  disabled?: boolean;
  onSelect: (waferSequence: number | null) => void;
}

function waferLabel(wafer: WaferSummary): string {
  const waferNumber = String(wafer.waferNumber).padStart(2, '0');
  return `#${wafer.waferSequence} · ${wafer.device} · ${wafer.lot} · W${waferNumber} · ${wafer.testProgram} · ${wafer.yield.toFixed(2)}% yield`;
}

export function WaferPicker({
  initialSequence = null,
  disabled = false,
  onSelect,
}: WaferPickerProps): ReactElement {
  const { api } = useAuth();
  const inputId = useId();
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState(initialSequence ? `#${initialSequence}` : '');
  const [debouncedInput, setDebouncedInput] = useState(input);
  const [selected, setSelected] = useState<WaferSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  /* The arrival wafer is resolved at most once. initialSequence comes from
     navigation state and never becomes null, so without this the effect below
     re-arms every time the field is cleared: type a lot code, and the moment
     the results happen to contain the wafer you arrived from, the picker
     replaces what you typed with it. You could not browse the lot you came
     from, and — since the selection is now reported to the parent — the action
     was enabled on a wafer you did not choose. */
  const arrivalResolved = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedInput(input), 180);
    return () => window.clearTimeout(timer);
  }, [input]);

  const search = selected ? '' : debouncedInput.trim();
  const wafers = useQuery({
    queryKey: ['wafer-picker', search],
    enabled: open || (initialSequence !== null && selected === null),
    queryFn: () =>
      api.listWafers({
        search: search || undefined,
        page: 1,
        pageSize: 8,
      }),
  });

  const items = wafers.data?.items ?? [];

  useEffect(() => {
    setActiveIndex(items.length > 0 ? 0 : -1);
  }, [items.length, search]);

  useEffect(() => {
    if (initialSequence === null || selected !== null || arrivalResolved.current) return;
    const exact = items.find((wafer) => wafer.waferSequence === initialSequence);
    if (!exact) return;
    arrivalResolved.current = true;
    setSelected(exact);
    setInput(waferLabel(exact));
    /*
     * Tell the parent, exactly as choose() does. Without this the picker's
     * selection and the parent's idea of it are two sources of truth that agree
     * only by both starting from initialSequence — so clearing the input (which
     * reports null) and then letting this effect re-resolve the same wafer left
     * the screen showing a chosen wafer with the action disabled, and no way
     * out but picking again.
     */
    onSelect(exact.waferSequence);
  }, [initialSequence, items, selected, onSelect]);

  const choose = (wafer: WaferSummary): void => {
    setSelected(wafer);
    setInput(waferLabel(wafer));
    setOpen(false);
    onSelect(wafer.waferSequence);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(current + 1, items.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault();
      const active = items[activeIndex];
      if (active) choose(active);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
  };

  return (
    <div className="field wafer-picker-field" ref={root} onBlur={onBlur} data-testid="wafer-picker">
      <label className="field-label" htmlFor={inputId}>
        Find a wafer
      </label>
      <div className="wafer-picker">
        <Icon name="search" size={15} />
        <input
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
          }
          placeholder="Sequence, device, lot, W07, or program"
          data-testid="wafer-picker-input"
          value={input}
          disabled={disabled}
          onFocus={(event) => {
            setOpen(true);
            event.currentTarget.select();
          }}
          onChange={(event) => {
            setInput(event.target.value);
            setSelected(null);
            setOpen(true);
            onSelect(null);
          }}
          onKeyDown={onKeyDown}
        />
        {open ? (
          <div
            className="wafer-picker-menu"
            id={listId}
            role="listbox"
            data-testid="wafer-picker-menu"
          >
            {wafers.isFetching ? (
              <div
                className="wafer-picker-state"
                role="status"
                data-testid="wafer-picker-searching"
              >
                Searching wafers…
              </div>
            ) : null}
            {!wafers.isFetching && wafers.error ? (
              <div className="wafer-picker-state is-error" data-testid="wafer-picker-error">
                {errorMessage(wafers.error)}
              </div>
            ) : null}
            {!wafers.isFetching && !wafers.error && items.length === 0 ? (
              <div className="wafer-picker-state" data-testid="wafer-picker-empty">
                No matching wafers.
              </div>
            ) : null}
            {!wafers.isFetching
              ? items.map((wafer, index) => (
                  <button
                    id={`${listId}-option-${index}`}
                    key={wafer.waferSequence}
                    type="button"
                    role="option"
                    /* One identifier for every row, with the wafer's identity
                       beside it rather than inside it: a test scopes to the
                       row it wants by sequence, and no identifier changes when
                       the list does. */
                    data-testid="wafer-picker-option"
                    data-wafer-sequence={wafer.waferSequence}
                    aria-selected={index === activeIndex}
                    className={index === activeIndex ? 'is-active' : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(wafer)}
                  >
                    <span>
                      <strong>#{wafer.waferSequence}</strong>
                      <span>{wafer.lot}</span>
                      <span>W{String(wafer.waferNumber).padStart(2, '0')}</span>
                    </span>
                    <small>
                      {wafer.device} · {wafer.testProgram} · {wafer.yield.toFixed(2)}% yield ·{' '}
                      {formatDateTime(wafer.finishTime)}
                    </small>
                  </button>
                ))
              : null}
          </div>
        ) : null}
      </div>
      <span className="field-hint">Search by any useful wafer identifier.</span>
    </div>
  );
}
