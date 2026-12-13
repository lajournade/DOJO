import { describe, expect, it } from 'vitest';
import { fold, searchBy, words } from '../../../src/store/search';

/** Des noms seuls : le texte cherche est l'element lui-meme. */
const searchNames = (names: string[], query: string, limit?: number) =>
  searchBy(names, query, (name) => name, limit);

const CATALOGUE = [
  'Développé couché',
  'Développé incliné haltères',
  'Squat barre',
  'Presse à cuisses',
  'Curl marteau',
  'Élévations latérales',
  'Tractions',
];

describe(fold, () => {
  it('retire accents et majuscules', () => {
    expect(fold('ÉLÉVATIONS Latérales')).toBe('elevations laterales');
  });
});

describe(words, () => {
  it('coupe sur tout ce qui n est ni lettre ni chiffre', () => {
    expect(words("  Presse à cuisses (45°) - l'ancienne ")).toStrictEqual([
      'presse',
      'a',
      'cuisses',
      '45',
      'l',
      'ancienne',
    ]);
  });
});

describe(searchBy, () => {
  it('ne propose rien pour une saisie vide', () => {
    expect(searchNames(CATALOGUE, '')).toStrictEqual([]);
    expect(searchNames(CATALOGUE, '  -  ')).toStrictEqual([]);
  });

  it('trouve sans majuscules ni accents', () => {
    expect(searchNames(CATALOGUE, 'developpe')).toStrictEqual([
      'Développé couché',
      'Développé incliné haltères',
    ]);
    expect(searchNames(CATALOGUE, 'ELEVATION')).toStrictEqual(['Élévations latérales']);
    expect(searchNames(CATALOGUE, 'presse a cuisses')).toStrictEqual(['Presse à cuisses']);
  });

  it("trouve les mots dans n'importe quel ordre, debut de mot d'abord", () => {
    expect(searchNames(CATALOGUE, 'couche dev')).toStrictEqual(['Développé couché']);
    // « ss » commence un mot ? Non : il est au milieu de « presse » et « cuisses ».
    expect(searchNames(CATALOGUE, 'ss')).toStrictEqual(['Presse à cuisses']);
    expect(searchNames([...CATALOGUE, 'Ssquat'], 'ss')).toStrictEqual([
      'Ssquat',
      'Presse à cuisses',
    ]);
  });

  it('pardonne une faute de frappe, deux sur un mot long', () => {
    expect(searchNames(CATALOGUE, 'tractoins')).toStrictEqual(['Tractions']);
    expect(searchNames(CATALOGUE, 'devlope')).toContain('Développé couché');
    expect(searchNames(CATALOGUE, 'squta')).toStrictEqual(['Squat barre']);
    expect(searchNames(CATALOGUE, 'mrateau')).toStrictEqual(['Curl marteau']);
    expect(searchNames(CATALOGUE, 'elevatoins laterlaes')).toStrictEqual(['Élévations latérales']);
    // Le nom exact passe avant celui qui ne ressemble qu'avec une faute.
    expect(searchNames(['Cure', 'Curl'], 'curl')).toStrictEqual(['Curl', 'Cure']);
  });

  it('ne force pas une ressemblance sur un mot trop court ou trop loin', () => {
    expect(searchNames(CATALOGUE, 'sqt')).toStrictEqual([]);
    expect(searchNames(CATALOGUE, 'xyzw')).toStrictEqual([]);
    expect(searchNames(CATALOGUE, 'squat zzz')).toStrictEqual([]);
  });

  it('borne le nombre de propositions et departage par ordre alphabetique', () => {
    const many = ['Curl d', 'Curl b', 'Curl c', 'Curl a'];
    expect(searchNames(many, 'curl', 2)).toStrictEqual(['Curl a', 'Curl b']);
  });
});
