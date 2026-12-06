import {useEffect, useRef, useState} from 'react';
import type {ConceptKey} from '../engine/evidence.ts';
import type {Match} from '../types/match.ts';
import {createTake, decodeEntry, prefix} from './model.ts';
import type {Activity, Entry, Take, TakeInput} from './model.ts';

const unavailable = 'Browser storage is unavailable. Your changes are available in this tab for this session.';

function readEntries(match: Match): {entries: Entry[]; warning: string} {
  const entries: Entry[] = [];
  const namespace = prefix(match);
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(namespace)) continue;
      const raw = localStorage.getItem(key);
      const entry = raw && decodeEntry(raw, match, key.slice(namespace.length));
      if (entry) entries.push(entry);
    }
    return {entries, warning: ''};
  } catch { return {entries, warning: unavailable}; }
}

export function useJournal(match: Match) {
  const [initial] = useState(() => readEntries(match));
  const [entries, setEntries] = useState(initial.entries);
  const [storageWarning, setStorageWarning] = useState(initial.warning);
  const current = useRef(entries);
  const inMemory = useRef(new Map<string, Entry | null>());
  const namespace = prefix(match);

  function replace(id: string, entry: Entry | null) {
    const next = current.current.filter(item => item.id !== id);
    if (entry) next.push(entry);
    current.current = next;
    setEntries(next);
  }

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === null) {
        const {entries: stored} = readEntries(match);
        const next = [...stored.filter(entry => !inMemory.current.has(entry.id))];
        for (const item of inMemory.current.values()) if (item) next.push(item);
        current.current = next;
        setEntries(next);
      } else if (event.key.startsWith(namespace)) {
        const id = event.key.slice(namespace.length);
        if (!inMemory.current.has(id)) {
          replace(id, event.newValue === null ? null : decodeEntry(event.newValue, match, id));
        }
      }
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [match, namespace]);

  function persist(id: string, entry: Entry | null) {
    try {
      if (entry) localStorage.setItem(namespace + id, JSON.stringify(entry));
      else localStorage.removeItem(namespace + id);
      inMemory.current.delete(id);
      if (!inMemory.current.size) setStorageWarning('');
    } catch {
      inMemory.current.set(id, entry);
      setStorageWarning(unavailable);
    }
    replace(id, entry);
  }

  function track(kind: Activity['kind'], cursor: number, concept?: ConceptKey) {
    if (!Number.isInteger(cursor) || cursor < 0 || cursor > match.deliveries.length) return;
    const id = concept ? `concept-${concept}-${cursor}` : `moment-${cursor}`;
    if (current.current.some(item => item.id === id)) return;
    persist(id, {kind, id, cursor, createdAt: new Date().toISOString(), ...(concept && {concept})});
  }
  function saveTake(input: TakeInput) {
    const activity = current.current.filter((item): item is Activity => item.kind !== 'take');
    const take = createTake(match, input, activity);
    if (!decodeEntry(JSON.stringify(take), match, take.id)) {
      throw new Error('This review could not be saved. Check the opinion and its match evidence.');
    }
    persist(take.id, take);
    return take.id;
  }
  function attachAnalysis(id: string, analysis: import('../types/analysis').ChallengeResult) {
    const take = current.current.find(entry => entry.id === id);
    if (take?.kind !== 'take') return;
    const {support, oppose, context, assessment, reasoning, missing, reflection} = analysis;
    const updated = {...take, review: {support, oppose, context, ai: {assessment, reasoning, missing, reflection}}};
    if (!decodeEntry(JSON.stringify(updated), match, id)) throw new Error('Invalid review');
    persist(id, updated);
  }
  function addLater(id: string, cursor: number, text: string) {
    const take = current.current.find(item => item.id === id);
    if (take?.kind !== 'take' || cursor <= take.cursor || cursor > match.deliveries.length ||
        (take.later && cursor < take.later.cursor) || !text.trim() || text.length > 600) return;
    persist(id, {...take, later: {cursor, text: text.trim()}});
  }
  return {
    takes: entries.filter((item): item is Take => item.kind === 'take')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    activities: entries.filter((item): item is Activity => item.kind !== 'take')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    exploreConcept: (key: ConceptKey, cursor: number) => track('concept', cursor, key),
    investigate: (cursor: number) => track('moment', cursor),
    saveTake, attachAnalysis, addLater, deleteTake: (id: string) => persist(id, null), storageWarning,
  };
}
export type Journal = ReturnType<typeof useJournal>;
