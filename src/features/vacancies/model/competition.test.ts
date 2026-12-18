import { describe, it, expect } from 'vitest';
import { areaOf, competition, levelOf, regionsOf } from './competition';

describe('competition', () => {
  it('maps roles to areas, product before analytics', () => {
    expect(areaOf('Продуктовый аналитик')).toBe('product');
    expect(areaOf('Junior Data Analyst')).toBe('analytics');
    expect(areaOf('QA-инженер')).toBe('qa');
    expect(areaOf('Frontend Developer')).toBe('dev');
    expect(areaOf('UX-дизайнер')).toBe('design');
    expect(areaOf('Повар')).toBe('other');
  });

  it('finds regions in the city list', () => {
    expect(regionsOf('Москва, Санкт-Петербург')).toStrictEqual(['msk', 'spb']);
    expect(regionsOf('СПб')).toStrictEqual(['spb']);
    expect(regionsOf('Казань')).toStrictEqual([]);
  });

  it('grades the index', () => {
    expect([levelOf(2), levelOf(4), levelOf(7.9), levelOf(8), levelOf(12)]).toStrictEqual([
      'low',
      'normal',
      'normal',
      'high',
      'veryHigh',
    ]);
  });

  it('builds a row per role and region plus all of Russia', () => {
    expect(competition(['Аналитик данных', ' '], 'Москва')).toStrictEqual([
      {
        role: 'Аналитик данных',
        area: 'analytics',
        region: 'msk',
        index: 11.4,
        prev: 10.2,
        level: 'high',
      },
      {
        role: 'Аналитик данных',
        area: 'analytics',
        region: 'ru',
        index: 9.6,
        prev: 9.1,
        level: 'high',
      },
    ]);
    expect(competition([], 'Москва')).toStrictEqual([]);
    expect(competition(['Менеджер по продажам'], '').map((r) => [r.region, r.level])).toStrictEqual(
      [['ru', 'low']],
    );
  });
});
