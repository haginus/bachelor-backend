import { isArray, isEqual, isObject, transform } from 'lodash';
import fs from 'fs';
import path from 'path';
import { CommitteeMember } from '../grading/entities/committee-member.entity';

export function stripTime(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function inclusiveDate(date: Date): Date {
  const strippedDate = stripTime(date);
  strippedDate.setDate(strippedDate.getDate() + 1);
  return strippedDate;
}

export function isDateInInclusiveRange(date: Date, startDate: Date, endDate: Date): boolean {
  const strippedStartDate = stripTime(startDate);
  const strippedEndDate = inclusiveDate(endDate);
  return date >= strippedStartDate && date < strippedEndDate;
}

export function safePath(...args: string[]): string {
  const resultedPath = path.join(...args);
  fs.mkdirSync(path.dirname(resultedPath), { recursive: true });
  return resultedPath;
}

export function indexArray<T, K extends string | number>(array: readonly T[], getKey: (item: T) => K) {
  return array.reduce((acc, item) => {
    acc[getKey(item)] = item;
    return acc;
  }, {} as Record<K, T>);
}

export function groupBy<T, K extends string | number>(array: readonly T[], getKey: (item: T) => K) {
  return array.reduce((acc, item) => {
    const key = getKey(item);
    if(!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(item);
    return acc;
  }, {} as Record<K, T[]>);
}

/** Groups an array of items by a key function, preserving the order of the first occurrence of each key. */
export function stableGroupBy<T, K extends string | number>(array: readonly T[], getKey: (item: T) => K): T[][] {
  const groups: T[][] = [];
  const groupMap: Record<K, T[]> = {} as Record<K, T[]>;
  for(const item of array) {
    const key = getKey(item);
    if(!groupMap[key]) {
      groupMap[key] = [];
      groups.push(groupMap[key]);
    }
    groupMap[key].push(item);
  }
  return groups;
}

export function uniqueArray<T, K extends string | number>(array: T[], getKey: (item: T) => K): T[] {
  const result: T[] = [];
  const index: Record<K, boolean> = {} as Record<K, boolean>;
  for(const item of array) {
    const key = getKey(item);
    if(!index[key]) {
      index[key] = true;
      result.push(item);
    }
  }
  return result;
}

export function unaccent(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function ellipsize(str: string, maxLength: number, mode: 'start' | 'middle' | 'end' = 'end'): string {
  if (str.length <= maxLength) {
    return str;
  }
  switch (mode) {
    case 'start':
      return '...' + str.slice(str.length - maxLength + 3);
    case 'middle':
      const half = Math.floor((maxLength - 3) / 2);
      return str.slice(0, half) + '...' + str.slice(str.length - half);
    case 'end':
    default:
      return str.slice(0, maxLength - 3) + '...';
  }
}

export function removeCharacters(str: string, characters: string[]) {
  const charactersSet = new Set(characters);
  return str.split('').filter(c => !charactersSet.has(c)).join('');
}

export function toComparable(value: string | number | Date): string | number {
  if(value instanceof Date) {
    return value.getTime();
  }
  return value;
}

type GetValueFn<T> = (item: T) => string | number | Date;

type SortCriterion<T> = 
  | GetValueFn<T>
  | {
    getValue: GetValueFn<T>;
    direction?: 'asc' | 'desc';
  };

export function sortArray<T>(array: T[], criteria: SortCriterion<T>[]): T[] {
  function sortFn(a: T, b: T): number {
    for(const criterion of criteria) {
      const getValue = typeof criterion === 'function' ? criterion : criterion.getValue;
      const direction = typeof criterion === 'function' ? 'asc' : criterion.direction ?? 'asc';
      const dir = direction === 'desc' ? -1 : 1;
      const aValue = toComparable(getValue(a));
      const bValue = toComparable(getValue(b));
      if (aValue < bValue) return -1 * dir;
      if (aValue > bValue) return 1 * dir;
    }
    return 0;
  };
  return array.sort(sortFn);
}

export function filterFalsy<T>(array: (T | null | undefined | false)[]): T[] {
  return array.filter((item): item is T => item !== null && item !== undefined && item !== false);
}

export function sortCommitteeMembers(members: CommitteeMember[]): CommitteeMember[] {
  const titleOrder = {
    "P": 0,
    "C": 1,
    "L": 2,
    "A": 3,
    "D": 4,
  };
  return sortArray(members, [
    member => member.role === 'president' ? -100 : (member.role === 'secretary' ? 100 : 0),
    member => titleOrder[member.teacher?.title?.[0] || 'Z'] || 0,
  ]);
}

export function getDocumentStoragePath(fileName: string): string {
  return safePath(process.cwd(), 'storage', 'documents', fileName);
}

/** Where the report of a closed session is kept */
export function getSessionReportStoragePath(sessionId: number): string {
  return safePath(process.cwd(), 'storage', 'session-reports', `${sessionId}.zip`);
}

export function deepDiff(object: Record<any, any>, base: Record<any, any>): Record<any, any> {
  return transform(object, (result, value, key) => {
    if(!isEqual(value, base[key])) {
      result[key] = (isObject(value) && isObject(base[key]) && !isArray(value)) ? deepDiff(value, base[key]) : value;
    }
  });
}

export function getContentDispositionHeader(fileName: string): string {
  const asciiFileName = unaccent(fileName);
  const encodedFileName = encodeURIComponent(fileName);
  return `inline; filename="${asciiFileName}"; filename*=UTF-8''${encodedFileName}`;
}

export function truncateNumber(number: number, decimalPlaces: number) {
  const factor = Math.pow(10, decimalPlaces);
  // Floating point errors would lose a digit: 8.06 * 100 is 805.9999999999999
  return Math.floor(Number((number * factor).toFixed(6))) / factor;
}
