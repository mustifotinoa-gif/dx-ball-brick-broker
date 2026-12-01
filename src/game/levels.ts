import { BrickKind, LevelDefinition } from './types';

/**
 * Layout Legend (12 columns):
 * '.' = empty
 * '1'-'6' = standard brick (color palette 0-5)
 * 'A' = armored2 (2 hits)
 * 'B' = armored3 (3 hits)
 * 'T' = TNT explosive brick
 * 'S' = indestructible steel block
 */
export const LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'Klasik Başlangıç',
    subtitle: '4 sıralı saf tuğla duvarı',
    rows: 4,
    cols: 12,
    layout: [
      '111111111111',
      '222222222222',
      '333333333333',
      '444444444444',
    ],
  },
  {
    id: 2,
    name: 'Piramit Kalesi',
    subtitle: '5 sıralı kademeli dizilim ve ilk zırhlar',
    rows: 5,
    cols: 12,
    layout: [
      '....1111....',
      '...22TT22...',
      '..33333333..',
      '.444A44A444.',
      '55A555555A55',
    ],
  },
  {
    id: 3,
    name: 'Çifte Kule',
    subtitle: '6 sıralı ikiz kule ve merkez geçidi',
    rows: 6,
    cols: 12,
    layout: [
      '11111..11111',
      '22T22..22T22',
      '33333..33333',
      '4A4A4..4A4A4',
      '55555..55555',
      'AAAAA..AAAAA',
    ],
  },
  {
    id: 4,
    name: 'Elmas Geçidi',
    subtitle: '7 sıralı elmas zırh ve TNT çekirdeği',
    rows: 7,
    cols: 12,
    layout: [
      '.....11.....',
      '....2AA2....',
      '...33TT33...',
      '..4A4444A4..',
      '...55TT55...',
      '....6AA6....',
      'S....11....S',
    ],
  },
  {
    id: 5,
    name: 'Çelik Kafes',
    subtitle: '6 sıralı çelik sütunlar ve patlayıcı odalar',
    rows: 6,
    cols: 12,
    layout: [
      '11A111111A11',
      '222T2222T222',
      '3S33333333S3',
      '4S44A44A44S4',
      '555T5555T555',
      '66A666666A66',
    ],
  },
  {
    id: 6,
    name: 'Dalga Kalkanı',
    subtitle: '8 sıralı kıvrımlı zırh dalgaları',
    rows: 8,
    cols: 12,
    layout: [
      '111......111',
      '2222....2222',
      '333A3..3A333',
      '4444T44T4444',
      '55A55BB55A55',
      '666666666666',
      '.AAAA..AAAA.',
      '..22222222..',
    ],
  },
  {
    id: 7,
    name: 'TNT Deposu',
    subtitle: '7 sıralı zincirleme patlama hattı',
    rows: 7,
    cols: 12,
    layout: [
      'B1111111111B',
      '1T22A22A22T1',
      '22T333333T22',
      '3A3T4BB4T3A3',
      '44T555555T44',
      '5T66A66A66T5',
      'S.AA.TT.AA.S',
    ],
  },
  {
    id: 8,
    name: 'Kale Surları',
    subtitle: '9 sıralı ağır burçlar ve çelik kapılar',
    rows: 9,
    cols: 12,
    layout: [
      'BB..BBBB..BB',
      '11..1111..11',
      '22222TT22222',
      '3A33333333A3',
      '444A4444A444',
      '55T55BB55T55',
      '666666666666',
      'S.AAA..AAA.S',
      '..111..111..',
    ],
  },
  {
    id: 9,
    name: 'Labirent Çekirdeği',
    subtitle: '10 sıralı derin zırh labirenti',
    rows: 10,
    cols: 12,
    layout: [
      'BBBBBBBBBBBB',
      '1111.TT.1111',
      '2A22.22.22A2',
      '333333333333',
      '44S44AA44S44',
      '5555T55T5555',
      '6A66666666A6',
      '1111B11B1111',
      '22T222222T22',
      'AAA..33..AAA',
    ],
  },
  {
    id: 10,
    name: 'Altın Taç',
    subtitle: '9 sıralı büyük final — ağır zırh ve çelik muhafızlar',
    rows: 9,
    cols: 12,
    layout: [
      'B...B..B...B',
      '11..1111..11',
      '2A222TT222A2',
      '33B333333B33',
      '444T4BB4T444',
      '5A55555555A5',
      '6666T66T6666',
      'S.BBA..ABB.S',
      '.2222222222.',
    ],
  },
];

export function parseCell(char: string): { kind: BrickKind; hp: number; colorIndex: number } | null {
  switch (char) {
    case '1':
      return { kind: 'standard', hp: 1, colorIndex: 0 };
    case '2':
      return { kind: 'standard', hp: 1, colorIndex: 1 };
    case '3':
      return { kind: 'standard', hp: 1, colorIndex: 2 };
    case '4':
      return { kind: 'standard', hp: 1, colorIndex: 3 };
    case '5':
      return { kind: 'standard', hp: 1, colorIndex: 4 };
    case '6':
      return { kind: 'standard', hp: 1, colorIndex: 5 };
    case 'A':
      return { kind: 'armored2', hp: 2, colorIndex: 0 };
    case 'B':
      return { kind: 'armored3', hp: 3, colorIndex: 0 };
    case 'T':
      return { kind: 'tnt', hp: 1, colorIndex: 0 };
    case 'S':
      return { kind: 'steel', hp: 999, colorIndex: 0 };
    default:
      return null;
  }
}
