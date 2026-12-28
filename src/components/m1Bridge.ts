/*
 * M1 bridge calls (lane 3) — thin typed wrappers over lane 5's
 * src/native/bridge.ts, fixing the argument shapes the UI uses:
 * analyzeText(text, {strictness, overrides}), rhymeSearch(options),
 * scalar word arguments for overrides/saved words, shareText(options),
 * pickTextFile(). Kept in one place so screens import one module.
 */

import {
  addSavedWord,
  analyzeText,
  deleteOverride,
  listOverrides,
  listSavedWords,
  pickTextFile,
  removeSavedWord,
  rhymeSearch,
  setOverride,
  shareText,
} from "../native/bridge";
import type {
  PronunciationOverrides,
  RhymeCandidate,
  TextAnalysis,
} from "../contract";

export interface AnalyzeOptions {
  strictness: number;
  overrides: PronunciationOverrides;
}

export function analyzeTextM1(
  text: string,
  options: AnalyzeOptions,
): Promise<TextAnalysis> {
  return analyzeText(text, options);
}

export interface RhymeSearchOptions {
  word: string;
  strictness: number;
  limit?: number;
  minSyllables?: number;
  maxSyllables?: number;
  minLength?: number;
  maxLength?: number;
  overrides: PronunciationOverrides;
}

export interface RhymeSearchResult {
  results: RhymeCandidate[];
  dictionaryLoaded: boolean;
}

export function rhymeSearchM1(
  options: RhymeSearchOptions,
): Promise<RhymeSearchResult> {
  return rhymeSearch(options);
}

export function listOverridesM1(): Promise<PronunciationOverrides> {
  return listOverrides();
}

export function setOverrideM1(
  word: string,
  phonemes: string,
): Promise<PronunciationOverrides> {
  return setOverride(word, phonemes);
}

export function deleteOverrideM1(
  word: string,
): Promise<PronunciationOverrides> {
  return deleteOverride(word);
}

export function listSavedWordsM1(): Promise<string[]> {
  return listSavedWords();
}

export function addSavedWordM1(word: string): Promise<string[]> {
  return addSavedWord(word);
}

export function removeSavedWordM1(word: string): Promise<string[]> {
  return removeSavedWord(word);
}

export function shareTextM1(options: {
  filename: string;
  mimeType: string;
  text: string;
}): Promise<boolean> {
  return shareText(options);
}

export type PickedFile =
  | { cancelled: true }
  | { cancelled: false; name: string; text: string };

export function pickTextFileM1(): Promise<PickedFile> {
  return pickTextFile();
}
